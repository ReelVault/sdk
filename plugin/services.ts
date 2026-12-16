import type { ERROR_CODES } from "../common/errors";
import type { PluginServiceContract } from "./manifest";

export type { PluginServiceContract } from "./manifest";

/**
 * One published service contract. `pluginId` is the provider, never the consumer,
 * so a consumer can tell who owns the opaque implementation it received.
 */
export interface PluginServiceDescriptor {
	id: string;
	version: string;
	pluginId: string;
}

/**
 * Stable error codes used by every host service implementation. A consumer can
 * branch on `code` without parsing developer-facing messages.
 */
export type PluginServiceErrorCode =
	| (typeof ERROR_CODES)["pluginServiceMissing"]
	| (typeof ERROR_CODES)["pluginServiceIncompatible"]
	| (typeof ERROR_CODES)["pluginServiceInvalidRange"]
	| (typeof ERROR_CODES)["pluginServiceInvalidVersion"]
	| (typeof ERROR_CODES)["pluginServiceInvalidId"]
	| (typeof ERROR_CODES)["pluginServiceDuplicate"]
	| (typeof ERROR_CODES)["pluginServiceContractInvalid"];

/**
 * SDK-side error for service contract failures. Hosts may prefer their own
 * `DomainError`, but the `code`/`params` shape is identical so plugin code can
 * rely on the stable code regardless of the host implementation.
 */
export class PluginServiceError extends Error {
	readonly code: PluginServiceErrorCode;
	readonly category: "validation" | "not_found" | "conflict";
	readonly params?: Readonly<Record<string, string | number>> | undefined;

	constructor(code: PluginServiceErrorCode, message: string, params?: Readonly<Record<string, string | number>>) {
		super(message);
		this.name = "PluginServiceError";
		this.code = code;
		if (code === "plugin.service_missing") this.category = "not_found";
		else if (code === "plugin.service_duplicate") this.category = "conflict";
		else this.category = "validation";
		this.params = copiedServiceParams(params);
	}

	toJSON(): Record<string, unknown> {
		return {
			name: this.name,
			message: this.message,
			code: this.code,
			category: this.category,
			params: this.params,
		};
	}
}

/**
 * A JSON-safe own copy of a service error's params: string and number values
 * stay, a bigint reads as its text, and anything else is dropped, so a caller
 * mutating its object later or passing a cyclic value cannot break `toJSON`.
 */
function copiedServiceParams(
	params: Readonly<Record<string, string | number>> | undefined,
): Readonly<Record<string, string | number>> | undefined {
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

/**
 * Type parameter alias kept as a named wrapper so hosts can implement the
 * generic service methods with an erased, non-generic runtime signature.
 */
export type ServiceValue<T> = T;

/**
 * In-process service namespace published by the host. All methods require the
 * `pluginService` capability; the host enforces it per call.
 *
 * Implementations are opaque values owned by the providing plugin. They are
 * **trusted code, not a sandbox**: the host does not clone, wrap, validate or
 * time-box them. Consumers must not treat a returned value as isolated data.
 * Unloading a provider removes its registrations but does not reload consumers;
 * `require` fails closed from then on (`plugin.service_missing`).
 */
export interface PluginServices {
	/** Publishes an implementation under a contract id + exact version. Call the returned function to withdraw it. */
	provide<T>(contract: PluginServiceContract, implementation: ServiceValue<T>): () => void;
	/** Returns the highest matching implementation, or undefined when none is registered. */
	get<T>(id: string, range?: string): ServiceValue<T> | undefined;
	/** Like `get`, but throws `plugin.service_missing` / `plugin.service_incompatible` when nothing matches. */
	require<T>(id: string, range?: string): ServiceValue<T>;
	/** Public metadata only — never the implementations. */
	list(): PluginServiceDescriptor[];
}

/**
 * Canonical service-contract id: lowercase dotted segments. Each segment starts
 * with a letter, may contain digits and hyphens, and must not end with a hyphen.
 * Valid: `org.reelvault.test.kitchen-sink.probe`. Invalid: `.foo`, `foo..bar`,
 * `foo-`, `Foo`.
 */
export const SERVICE_ID_PATTERN = /^[a-z](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z](?:[a-z0-9-]*[a-z0-9])?)*$/;

/** True for a canonical service-contract id. */
export function isValidServiceId(id: string): boolean {
	if (typeof id !== "string") return false;

	return SERVICE_ID_PATTERN.test(id);
}

/** Semantic version broken into comparable parts; build metadata is intentionally omitted. */
export interface ParsedVersion {
	major: number;
	minor: number;
	patch: number;
	prerelease: readonly string[];
}

/** `1.2.3`, `1.2.3-beta.1`, `1.2.3+build`; an optional `v` prefix is tolerated. */
const VERSION_PATTERN =
	/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const LEADING_ZERO_PATTERN = /^0\d+$/;
const NUMERIC_PATTERN = /^\d+$/;

/** Comparison result: -1 (lower), 0 (equal) or 1 (higher). */
export type Ordering = -1 | 0 | 1;

/** Parses a strict semantic version, returning undefined for anything else. */
export function parseServiceVersion(version: string): ParsedVersion | undefined {
	if (typeof version !== "string") return undefined;
	const match = VERSION_PATTERN.exec(version.trim());
	if (!(match?.[1] && match[2] && match[3])) return undefined;

	const major = Number(match[1]);
	const minor = Number(match[2]);
	const patch = Number(match[3]);
	if (![major, minor, patch].every((value) => Number.isSafeInteger(value))) return undefined;

	const prerelease = match[4]?.split(".") ?? [];
	// Numeric prerelease identifiers must not have leading zeroes.
	if (prerelease.some((part) => LEADING_ZERO_PATTERN.test(part))) return undefined;

	return { major, minor, patch, prerelease };
}

export function isValidServiceVersion(version: string): boolean {
	return parseServiceVersion(version) !== undefined;
}

/**
 * Semantic precedence of two valid versions; build metadata is ignored.
 * An invalid version on either side gives `0`; validate both sides with
 * `isValidServiceVersion` first.
 */
export function compareServiceVersions(a: string, b: string): Ordering {
	const left = parseServiceVersion(a);
	const right = parseServiceVersion(b);
	if (!(left && right)) return 0;

	for (const key of ["major", "minor", "patch"] as const) {
		if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1;
	}

	return comparePrerelease(left.prerelease, right.prerelease);
}

/** Numeric identifiers have no leading zeroes, so digit length then text order equals numeric order. */
function compareNumericPrerelease(a: string, b: string): Ordering {
	if (a === b) return 0;
	if (a.length !== b.length) return a.length < b.length ? -1 : 1;

	return a < b ? -1 : 1;
}

function comparePrerelease(left: readonly string[], right: readonly string[]): Ordering {
	if (left.length === 0 && right.length === 0) return 0;
	if (left.length === 0) return 1;
	if (right.length === 0) return -1;

	for (let index = 0; index < Math.min(left.length, right.length); index++) {
		const a = left[index] ?? "";
		const b = right[index] ?? "";
		const aNumeric = NUMERIC_PATTERN.test(a);
		const bNumeric = NUMERIC_PATTERN.test(b);
		if (aNumeric && bNumeric) {
			const ordering = compareNumericPrerelease(a, b);
			if (ordering !== 0) return ordering;
		} else if (aNumeric !== bNumeric) {
			// Numeric identifiers always have lower precedence than alphanumeric ones.
			return aNumeric ? -1 : 1;
		} else if (a !== b) {
			return a < b ? -1 : 1;
		}
	}

	if (left.length === right.length) return 0;

	return left.length < right.length ? -1 : 1;
}

type ServiceRange = { kind: "any" } | { kind: "exact"; version: ParsedVersion } | { kind: "caret"; version: ParsedVersion };

/** True when the range is omitted, an exact semantic version or `^x.y.z`. */
export function isValidServiceRange(range: string | undefined): boolean {
	if (range === undefined) return true;
	if (typeof range !== "string") return false;

	const trimmed = range.trim();

	return trimmed.startsWith("^") ? parseServiceVersion(trimmed.slice(1)) !== undefined : parseServiceVersion(trimmed) !== undefined;
}

function parseServiceRange(range: string | undefined): ServiceRange {
	if (range === undefined) return { kind: "any" };
	const raw: unknown = range;
	if (typeof raw !== "string") {
		throw new PluginServiceError("plugin.service_invalid_range", `Invalid service version range: ${String(raw)}`, {
			range: typeof raw === "number" ? raw : String(raw),
		});
	}

	const trimmed = raw.trim();
	if (trimmed.startsWith("^")) {
		const version = parseServiceVersion(trimmed.slice(1));
		if (version) return { kind: "caret", version };
	} else {
		const version = parseServiceVersion(trimmed);
		if (version) return { kind: "exact", version };
	}

	throw new PluginServiceError("plugin.service_invalid_range", `Invalid service version range: ${range}`, { range });
}

/**
 * Matches a provider version against a consumer range. Exact ranges compare
 * semantic precedence; `^x.y.z` allows compatible releases within the same
 * major (or, for `0.x`, minor / `0.0.x` patch) line. An omitted range matches
 * any valid version. Invalid ranges throw `plugin.service_invalid_range`.
 */
export function matchesServiceRange(version: string, range: string | undefined): boolean {
	const candidate = parseServiceVersion(version);
	if (!candidate) return false;

	const parsed = parseServiceRange(range);
	switch (parsed.kind) {
		case "any":
			return true;
		case "exact":
			return compareServiceVersions(version, normalizedVersion(parsed.version)) === 0;
		case "caret":
			return matchesCaret(candidate, parsed.version);
		default:
			return false;
	}
}

/** Re-serialises a parsed version without the tolerated `v` prefix or whitespace. */
function normalizedVersion(version: ParsedVersion): string {
	const pre = version.prerelease.length > 0 ? `-${version.prerelease.join(".")}` : "";

	return `${version.major}.${version.minor}.${version.patch}${pre}`;
}

function matchesCaret(candidate: ParsedVersion, base: ParsedVersion): boolean {
	if (compareServiceVersions(normalizedVersion(candidate), normalizedVersion(base)) < 0) return false;

	// A prerelease in the range opts into prereleases of that exact tuple only.
	if (base.prerelease.length > 0) {
		return (
			candidate.major === base.major &&
			candidate.minor === base.minor &&
			candidate.patch === base.patch &&
			comparePrerelease(candidate.prerelease, base.prerelease) >= 0
		);
	}
	// A plain release range never quietly selects a prerelease of a later tuple.
	if (candidate.prerelease.length > 0) return false;

	if (candidate.major !== base.major) return false;
	if (base.major > 0) return true;
	if (candidate.minor !== base.minor) return false;
	if (base.minor > 0) return true;

	return candidate.patch === base.patch;
}
