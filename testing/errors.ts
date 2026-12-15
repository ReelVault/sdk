import type { ErrorCode } from "../common/errors";

type ErrorCategory = "validation" | "not_found" | "forbidden" | "conflict" | "too_many_requests" | "internal";

/** A production-shaped error: code and category are what a plugin can branch on. */
export class PluginTestHostError extends Error {
	readonly category: ErrorCategory;
	readonly code: ErrorCode;
	readonly params?: Readonly<Record<string, string | number>> | undefined;

	constructor(category: ErrorCategory, code: ErrorCode, message: string, cause?: Error, params?: Record<string, string | number>) {
		super(message, cause === undefined ? undefined : { cause });
		this.name = "PluginTestHostError";
		this.category = category;
		this.code = code;
		this.params = copiedErrorParams(params);
	}

	toJSON(): Record<string, unknown> {
		return {
			name: this.name,
			message: this.message,
			category: this.category,
			code: this.code,
			params: this.params,
			cause: serializedCause(this),
		};
	}
}

/**
 * A JSON-safe own copy of error params: string and number values stay, a bigint
 * reads as its text, and anything else is dropped, so a caller mutating its
 * object later or passing a cyclic value cannot break `toJSON`.
 */
function copiedErrorParams(params: Record<string, string | number> | undefined): Readonly<Record<string, string | number>> | undefined {
	if (params === undefined || typeof params !== "object") return undefined;

	let keys: string[];
	try {
		keys = Object.keys(params);
	} catch {
		return undefined;
	}

	const copy: Record<string, string | number> = {};
	for (const key of keys) {
		let value: unknown;
		try {
			value = (params as Record<string, unknown>)[key];
		} catch {
			continue;
		}
		if (typeof value === "string" || typeof value === "number") {
			Object.defineProperty(copy, key, { value, enumerable: true, writable: true, configurable: true });
		} else if (typeof value === "bigint") {
			Object.defineProperty(copy, key, { value: value.toString(), enumerable: true, writable: true, configurable: true });
		}
	}

	return Object.freeze(copy);
}

interface SerializableError extends Error {
	toJSON(): Record<string, unknown>;
}

function hasToJSON(error: Error): error is SerializableError {
	return "toJSON" in error && typeof error.toJSON === "function";
}

/**
 * The serialized `cause` for `toJSON()`: a cause with its own `toJSON()` (a
 * nested host error, a plugin service error) serializes through it, keeping
 * its code and context; any other error is just its name and message.
 *
 * A cause chain that loops back to the error being serialized would recurse
 * through nested `toJSON()` calls until the stack overflows; that link
 * degrades to `{ name, message }` instead, like the client errors. Walking
 * the chain first is enough: the owner appears in it before any node repeats.
 *
 * A foreign cause whose own `toJSON()` throws (or returns a graph JSON
 * cannot write) degrades to the same leaf, so no caller code runs unguarded
 * inside a host error's serialization. The cause itself is read inside the
 * guard too: a subclass getter that throws leaves the error without a
 * serialized cause instead of breaking `toJSON()`.
 */
function serializedCause(owner: Error): Record<string, unknown> | undefined {
	let cause: unknown;
	try {
		cause = owner.cause;
	} catch {
		return undefined;
	}
	if (!(cause instanceof Error)) return undefined;

	try {
		for (let current: unknown = cause, seen = new Set<Error>(); current instanceof Error && !seen.has(current); current = current.cause) {
			if (current === owner) return safeErrorLeaf(cause);
			seen.add(current);
		}
	} catch {
		return safeErrorLeaf(cause);
	}

	return serializedCauseValue(cause);
}

/** One error as just its name and message, read defensively so even a foreign accessor cannot throw. */
function errorLeaf(error: Error): { name: string; message: string } {
	try {
		return { name: error.name, message: error.message };
	} catch {
		return { name: "Error", message: "" };
	}
}

/** {@link errorLeaf} probed for JSON-writability, so a leaf carrying a mutated non-string name/message still cannot break a logger. */
function safeErrorLeaf(error: Error): { name: string; message: string } {
	const leaf = errorLeaf(error);
	try {
		JSON.stringify(leaf);

		return leaf;
	} catch {
		return { name: "Error", message: "" };
	}
}

/**
 * One cause through its own guarded `toJSON()`, degrading to
 * {@link safeErrorLeaf} when that throws or cannot be written as JSON. The
 * result is materialized into a plain JSON value inside the guard, so a
 * stateful foreign `toJSON()` nested in it cannot run again and throw when a
 * logger stringifies the already-serialized error.
 */
function serializedCauseValue(cause: Error): Record<string, unknown> {
	try {
		const serialized: unknown = hasToJSON(cause) ? cause.toJSON() : safeErrorLeaf(cause);
		if (!isRecord(serialized)) return safeErrorLeaf(cause);
		const json = JSON.stringify(serialized);
		const materialized: unknown = JSON.parse(json);

		return isRecord(materialized) ? materialized : safeErrorLeaf(cause);
	} catch {
		return safeErrorLeaf(cause);
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function fail(
	category: ErrorCategory,
	code: ErrorCode,
	message: string,
	causeOrParams?: Error | Record<string, string | number>,
	params?: Record<string, string | number>,
): never {
	if (causeOrParams instanceof Error) throw new PluginTestHostError(category, code, message, causeOrParams, params);
	throw new PluginTestHostError(category, code, message, undefined, causeOrParams);
}
