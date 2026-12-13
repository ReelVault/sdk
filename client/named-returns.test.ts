import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const RESOURCES_DIR = join(import.meta.dir, "resources");
const WHITESPACE = /\s/;
const PROMISE_OPEN = /(?:Promise|PromiseLike)\s*</g;
const GENERIC_CALL_OPEN = /\b(?:_(?:get|post|put|patch|delete|requestRaw|request)|request)\s*</g;
/** Generic wrappers whose argument is the shape itself, so an anonymous object inside one is a return by another name. */
const WRAPPER_OPEN = /^([A-Za-z_$][\w$]*)\s*</;
const WRAPPER_NAMES: ReadonlySet<string> = new Set(["Array", "ReadonlyArray", "Readonly", "Promise", "PromiseLike", "Awaited"]);
/**
 * Utility wrappers whose first type argument is the shape itself
 * (`Omit<{ … }, "x">`, `Partial<{ … }>`, `Exclude<{ … }, "x">`).
 */
const FIRST_ARGUMENT_WRAPPERS: ReadonlySet<string> = new Set(["Omit", "Pick", "Partial", "Required", "NonNullable", "Exclude", "Extract"]);

/** Index just past the string literal starting at `start` (quotes and template literals, escapes honored). */
function skipString(text: string, start: number): number {
	const quote = text[start];
	let index = start + 1;
	while (index < text.length) {
		if (text[index] === "\\") index += 2;
		else if (text[index] === quote) return index + 1;
		else index++;
	}

	return text.length;
}

/** Index of the `>` closing the `<` at `openIndex`, or -1 when the brackets never balance. */
function matchingAngle(text: string, openIndex: number): number {
	let depth = 0;
	for (let index = openIndex; index < text.length; index++) {
		const char = text[index];
		if (char === '"' || char === "'" || char === "`") {
			index = skipString(text, index) - 1;
		} else if (char === "=" && text[index + 1] === ">") {
			index++;
		} else if (char === "<") {
			depth++;
		} else if (char === ">") {
			depth--;
			if (depth === 0) return index;
		}
	}

	return -1;
}

/** Splits a type expression on a separator that sits at bracket depth zero. */
function splitTopLevel(text: string, separator: string): string[] {
	const parts: string[] = [];
	let angle = 0;
	let paren = 0;
	let brace = 0;
	let bracket = 0;
	let start = 0;
	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		if (char === '"' || char === "'" || char === "`") {
			index = skipString(text, index) - 1;
			continue;
		}
		if (char === "=" && text[index + 1] === ">") {
			index++;
			continue;
		}
		if (char === "<") angle++;
		else if (char === ">") angle--;
		else if (char === "(") paren++;
		else if (char === ")") paren--;
		else if (char === "{") brace++;
		else if (char === "}") brace--;
		else if (char === "[") bracket++;
		else if (char === "]") bracket--;
		else if (char === separator && angle === 0 && paren === 0 && brace === 0 && bracket === 0) {
			parts.push(text.slice(start, index));
			start = index + 1;
		}
	}
	parts.push(text.slice(start));

	return parts;
}

function matchingParen(text: string, openIndex: number): number {
	let depth = 0;
	for (let index = openIndex; index < text.length; index++) {
		const char = text[index];
		if (char === '"' || char === "'" || char === "`") {
			index = skipString(text, index) - 1;
		} else if (char === "(") depth++;
		else if (char === ")") {
			depth--;
			if (depth === 0) return index;
		}
	}

	return -1;
}

/**
 * The two branches of a top-level conditional type (`T extends X ? A : B`),
 * or `undefined` when the segment is no conditional at this depth. A `?`
 * inside brackets belongs to whatever encloses it, and the `=>` of a
 * function type must not close an angle bracket.
 */
function conditionalBranches(segment: string): readonly [string, string] | undefined {
	const question = nextTopLevel(segment, 0, (char, next) => char === "?" && next !== ":");
	if (question === -1) return undefined;
	const colon = nextTopLevel(segment, question + 1, (char) => char === ":");
	if (colon === -1) return undefined;

	return [segment.slice(question + 1, colon), segment.slice(colon + 1)] as const;
}

/** Index of the first character at bracket depth zero satisfying `matches`, or -1. */
function nextTopLevel(segment: string, start: number, matches: (char: string, next: string | undefined) => boolean): number {
	let angle = 0;
	let paren = 0;
	let brace = 0;
	let bracket = 0;
	for (let index = start; index < segment.length; index++) {
		const char = segment[index];
		if (char === '"' || char === "'" || char === "`") {
			index = skipString(segment, index) - 1;
			continue;
		}
		if (char === "=" && segment[index + 1] === ">") {
			index++;
			continue;
		}
		if (char === "<") angle++;
		else if (char === ">") angle--;
		else if (char === "(") paren++;
		else if (char === ")") paren--;
		else if (char === "{") brace++;
		else if (char === "}") brace--;
		else if (char === "[") bracket++;
		else if (char === "]") bracket--;
		else if (angle === 0 && paren === 0 && brace === 0 && bracket === 0 && char !== undefined && matches(char, segment[index + 1]))
			return index;
	}

	return -1;
}

/**
 * An anonymous object type in return position: the Promise argument itself is
 * an object literal type, one member of its top-level union/intersection is
 * (`Omit<…> & { … }`, `Named | { … }`), one branch of a top-level conditional
 * is, or an `Array<…>`/readonly/array of one. Fragments inside a named
 * generic's own arguments (`PaginatedResponse<X & { … }>`) are that type's
 * business, not an anonymous return — except the first-argument utility
 * wrappers (`Omit`, `Partial`, `Exclude`, …), whose first argument is the
 * shape itself, and `Record`, whose value argument is.
 */
function isAnonymousReturnShape(typeText: string): boolean {
	return splitTopLevel(typeText, "|").some((unionMember) =>
		splitTopLevel(unionMember, "&").some((segment) => isAnonymousSegment(segment.trim())),
	);
}

function isAnonymousSegment(segment: string): boolean {
	if (segment.endsWith("[]")) return isAnonymousSegment(segment.slice(0, -2).trim());
	if (segment.startsWith("readonly ")) return isAnonymousSegment(segment.slice("readonly ".length).trim());
	if (segment.startsWith("(") && matchingParen(segment, 0) === segment.length - 1) {
		return isAnonymousReturnShape(segment.slice(1, -1));
	}
	if (segment.startsWith("{")) return true;
	const branches = conditionalBranches(segment);
	if (branches) return branches.some((branch) => isAnonymousReturnShape(branch.trim()));
	const wrapper = WRAPPER_OPEN.exec(segment);
	const wrapperName = wrapper?.[1];
	if (wrapperName !== undefined && wrapper) {
		const openIndex = wrapper[0].length - 1;
		const closeIndex = matchingAngle(segment, openIndex);
		if (closeIndex !== segment.length - 1) return false;
		const args = segment.slice(openIndex + 1, closeIndex);
		if (FIRST_ARGUMENT_WRAPPERS.has(wrapperName)) return isAnonymousReturnShape(splitTopLevel(args, ",")[0]?.trim() ?? "");
		if (wrapperName === "Record") {
			const value = splitTopLevel(args, ",")[1];

			return value !== undefined && isAnonymousReturnShape(value.trim());
		}
		if (WRAPPER_NAMES.has(wrapperName)) return isAnonymousReturnShape(args);
	}

	return false;
}

function anonymousReturns(source: string, fileName: string): string[] {
	const offenders: string[] = [];
	for (const match of source.matchAll(PROMISE_OPEN)) {
		const start = match.index;
		// Only a method's annotated return type counts: `): Promise<…>`.
		let before = start - 1;
		while (before >= 0 && WHITESPACE.test(source[before] ?? "")) before--;
		if (source[before] !== ":") continue;
		before--;
		while (before >= 0 && WHITESPACE.test(source[before] ?? "")) before--;
		if (source[before] !== ")") continue;

		const openIndex = start + match[0].length - 1;
		const closeIndex = matchingAngle(source, openIndex);
		if (closeIndex === -1) continue;
		if (isAnonymousReturnShape(source.slice(openIndex + 1, closeIndex))) {
			const line = source.slice(0, start).split("\n").length;
			offenders.push(`${fileName}:${line}`);
		}
	}

	// A generic request call whose type argument is an anonymous object returns
	// that shape just as surely as an annotated return does.
	for (const match of source.matchAll(GENERIC_CALL_OPEN)) {
		const start = match.index;
		const openIndex = start + match[0].length - 1;
		const closeIndex = matchingAngle(source, openIndex);
		if (closeIndex === -1) continue;
		if (isAnonymousReturnShape(source.slice(openIndex + 1, closeIndex))) {
			const line = source.slice(0, start).split("\n").length;
			offenders.push(`${fileName}:${line}`);
		}
	}

	return offenders;
}

function resourceFiles(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return resourceFiles(path);

		return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
	});
}

/** A client method returns a named, exported type: a consumer can import it, and the contract names what the server sends. */
describe("client resource return types", () => {
	test("no method returns an anonymous object type", () => {
		const offenders = resourceFiles(RESOURCES_DIR).flatMap((path) =>
			anonymousReturns(readFileSync(path, "utf8"), relative(RESOURCES_DIR, path)),
		);

		expect(offenders).toEqual([]);
	});

	test("detects the return shapes a line regex used to miss", () => {
		const rejected = [
			`class C { m(): Promise<{ a: string }> { throw new Error(); } }`,
			"class C {\n\tm(): Promise<\n\t\t{ a: string }\n\t> { throw new Error(); }\n}",
			`class C { m(): Promise<Omit<Named, "data"> & { data: Named[] }> { throw new Error(); } }`,
			`class C { m(): Promise<Named | { a: string }> { throw new Error(); } }`,
			`class C { m(): Promise<Array<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<{ a: string }[]> { throw new Error(); } }`,
			`class C { m(): Promise<Readonly<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<ReadonlyArray<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<readonly { a: string }[]> { throw new Error(); } }`,
			`class C { m(): Promise<({ a: string })[]> { throw new Error(); } }`,
			`class C { m(): Promise<Promise<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): PromiseLike<{ a: string }> { throw new Error(); } }`,
			`class C { m() { return this._get<{ a: string }>("/x"); } }`,
			`class C { m(): Promise<T extends unknown ? { a: string } : Named> { throw new Error(); } }`,
			`class C { m(): Promise<T extends unknown ? Named : { a: string }> { throw new Error(); } }`,
			`class C { m(): Promise<Omit<{ a: string }, "x">> { throw new Error(); } }`,
			`class C { m(): Promise<Pick<{ a: string }, "a">> { throw new Error(); } }`,
			`class C { m(): Promise<Record<string, { a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<Partial<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<Required<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<NonNullable<{ a: string }>> { throw new Error(); } }`,
			`class C { m(): Promise<Exclude<{ a: string }, "x">> { throw new Error(); } }`,
			`class C { m(): Promise<Extract<{ a: string }, "x">> { throw new Error(); } }`,
			`class C { m(): Promise<Awaited<{ a: string }>> { throw new Error(); } }`,
			`class C { m() { return this.request<{ a: string }>("/x"); } }`,
			`class C { m() { return this._request<{ a: string }>("/x"); } }`,
		];
		for (const source of rejected) {
			expect(anonymousReturns(source, "fixture.ts")).toHaveLength(1);
		}
	});

	test("accepts named returns, projections and fragments inside named generics", () => {
		const accepted = [
			`class C { m(): Promise<Named> { throw new Error(); } }`,
			`class C { m(): Promise<Array<Named>> { throw new Error(); } }`,
			`class C { m(): Promise<SelectFields<Named, F> | null> { throw new Error(); } }`,
			`class C { m(): Promise<PaginatedResponse<SelectFields<Named, F> & { state?: number }>> { throw new Error(); } }`,
			`class C { m(): Promise<Readonly<Named>> { throw new Error(); } }`,
			`class C { m(): Promise<ReadonlyArray<Named>> { throw new Error(); } }`,
			`class C { m(): Promise<readonly Named[]> { throw new Error(); } }`,
			`class C { m(): PromiseLike<Named> { throw new Error(); } }`,
			`class C { m() { return this._get<Named>("/x"); } }`,
			`class C { m() { return this._get<Array<Named>>("/x"); } }`,
			`class C { m(): Promise<T extends unknown ? Named : Named> { throw new Error(); } }`,
			`class C { m(): Promise<Omit<Named, "x">> { throw new Error(); } }`,
			`class C { m(): Promise<Pick<Named, "a">> { throw new Error(); } }`,
			`class C { m(): Promise<Record<string, Named>> { throw new Error(); } }`,
			`class C { m(): Promise<Partial<Named>> { throw new Error(); } }`,
			`class C { m(): Promise<Required<Named>> { throw new Error(); } }`,
			`class C { m(): Promise<NonNullable<Named>> { throw new Error(); } }`,
			`class C { m(): Promise<Exclude<Named, null>> { throw new Error(); } }`,
			`class C { m(): Promise<Extract<Named, "x">> { throw new Error(); } }`,
			`class C { m(): Promise<Awaited<Named>> { throw new Error(); } }`,
			`class C { m() { return this.request<Named>("/x"); } }`,
			`class C { m() { return this._request<Array<Named>>("/x"); } }`,
			`class C { m(): Promise<void> { throw new Error(); } }`,
			`class C { m(body: { a: string }): Promise<Named> { throw new Error(); } }`,
			`type Alias = Omit<Named, "x"> & { x: string }; class C { m(): Promise<Alias> { throw new Error(); } }`,
		];
		for (const source of accepted) {
			expect(anonymousReturns(source, "fixture.ts")).toEqual([]);
		}
	});
});
