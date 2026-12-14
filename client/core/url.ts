import { ReelVaultValidationError } from "./errors";
import type { QueryParams } from "./types";

const TRAILING_SLASH_REGEX = /\/+$/;

/** Schemes whose parser treats a backslash as a path separator. */
const SPECIAL_SCHEMES = new Set(["http:", "https:", "ws:", "wss:", "ftp:", "file:"]);

/** Any whitespace, including the Unicode spaces the `charCodeAt` checks below do not name. */
const WHITESPACE_REGEX = /\s/;

/**
 * Trims the URL parser's own padding set — C0 controls and space (code points
 * up to U+0020) — from both ends. `String.trim()` misses most C0 controls.
 */
function trimParserPadding(value: string): string {
	let start = 0;
	let end = value.length;
	while (start < end && value.charCodeAt(start) <= 0x20) start += 1;
	while (end > start && value.charCodeAt(end - 1) <= 0x20) end -= 1;

	return value.slice(start, end);
}

/**
 * Whether the trimmed base still carries a character the parser deletes,
 * encodes or drops — a C0/C1 control, whitespace (parser deletes tab/LF/CR
 * everywhere, so the builders would diverge), or a zero-width/bidi format
 * character. Such a base refuses instead of building two different addresses.
 */
function hasUnusableBaseChars(value: string): boolean {
	if (WHITESPACE_REGEX.test(value)) return true;
	for (let index = 0; index < value.length; index += 1) {
		const code = value.charCodeAt(index);
		if (
			code <= 0x20 ||
			(code >= 0x7f && code <= 0x9f) ||
			code === 0x200b ||
			code === 0x200e ||
			code === 0x200f ||
			(code >= 0x202a && code <= 0x202e)
		) {
			return true;
		}
	}

	return false;
}

/**
 * Encodes one value as a single path segment. An id containing "/" must not
 * become two segments, and "?" or "#" must not start a query or fragment.
 * A bare `"."`/`".."` — raw or reached by decoding once (`%2e%2e`, `.%2e`) —
 * must not ride as one either: `encodeURIComponent` leaves dots untouched and
 * the URL parser collapses those segments into the parent route, so they read
 * as an empty segment here and the path guard refuses them like every other
 * missing parameter (`ReelVaultValidationError`, rejected or thrown by the
 * synchronous builders). Dots inside a longer id (`a.b`, `.hidden`, `...`)
 * are not dot segments and encode unchanged.
 * A value with an unpaired surrogate cannot be encoded at all (`encodeURIComponent`
 * throws a bare `URIError`); it reads as an empty segment instead, so request
 * paths refuse it as a missing parameter (`ReelVaultValidationError` through the
 * path guard, rejected rather than thrown) and synchronous URL builders refuse
 * it the same way instead of linking to the wrong route.
 */
export function encodePathSegment(value: string | number): string {
	const text = String(value);
	try {
		const decoded = decodeURIComponent(text);
		if (decoded === "." || decoded === "..") return "";
	} catch {
		// A malformed percent sequence still encodes the "%" literally below,
		// as one segment; only an unencodable value fails there.
	}
	try {
		return encodeURIComponent(text);
	} catch {
		return "";
	}
}

/**
 * The resolved base address, without trailing slashes. A functional `baseUrl`
 * is only known here, so the resolved value is checked at every use: it must
 * be a non-empty string parseable as an absolute URL, the same rule the
 * synchronous builders always applied through `new URL`. Anything else —
 * an empty or relative text base, or a getter answering `undefined`, `null`
 * or a non-string — refuses with a `baseUrl` validation error instead of a
 * bare `TypeError` at the first request or a relative address reaching the
 * fetcher. A getter that throws its own error propagates it unchanged.
 * Surrounding whitespace is trimmed before the check: `URL.canParse` applies
 * the URL parser's own leading/trailing trim (C0 controls and space, a wider
 * set than `String.trim()`), so a padded base passes it, but only the
 * synchronous builder's `new URL` would trim the same way — the concatenation
 * builder would send the padding to the fetcher verbatim. Trimming here,
 * once — JS whitespace plus the parser's C0 set — gives every builder the
 * address the parser accepted. What trimming cannot settle refuses instead:
 * a control or whitespace character inside the address (the parser deletes
 * tab/LF/CR everywhere and rewrites the rest, so the builders would diverge),
 * a query or fragment (the `/v1` suffix would be swallowed into it), and a
 * backslash on a special scheme (the parser reads it as a separator the
 * concatenation builder would send raw).
 */
function baseOf(baseUrl: string | (() => string)): string {
	const base = typeof baseUrl === "function" ? baseUrl() : baseUrl;

	if (typeof base !== "string") {
		throw new ReelVaultValidationError([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL", value: base }]);
	}

	const refuse = (): never => {
		throw new ReelVaultValidationError([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL", value: base }]);
	};

	const trimmed = trimParserPadding(base.trim());
	if (!URL.canParse(trimmed)) refuse();
	if (hasUnusableBaseChars(trimmed) || trimmed.includes("?") || trimmed.includes("#")) refuse();

	if (SPECIAL_SCHEMES.has(new URL(trimmed).protocol) && trimmed.includes("\\")) refuse();

	return trimmed.replace(TRAILING_SLASH_REGEX, "");
}

/**
 * Builds the final versioned API URL from the base address and the resource path.
 * A path prefix on the base (a server behind `https://host/reelvault`) is kept.
 */
export function buildUrl(baseUrl: string | (() => string), path: string): URL {
	return new URL(`${baseOf(baseUrl)}/v1${path}`);
}

/**
 * String form of {@link buildUrl}. Parsing and serializing a URL on every
 * request cost ~12x the plain concatenation for requests without a query;
 * the query is serialized with `URLSearchParams`, so its encoding is unchanged.
 */
export function buildRequestUrl(
	baseUrl: string | (() => string),
	path: string,
	query?: QueryParams,
	options: { method?: string | undefined } = {},
): string {
	const url = `${baseOf(baseUrl)}/v1${path}`;
	if (query === undefined) return url;

	const params = new URLSearchParams();
	appendQueryParams(params, query, { method: options.method, url });
	const search = params.toString();
	if (search === "") return url;

	return `${url}${url.includes("?") ? "&" : "?"}${search}`;
}

/**
 * One query value as wire text: dates serialize as ISO strings and primitives
 * as themselves. Anything nested (an object, a nested array, a function) is a
 * caller bug — refuse it as a validation error instead of sending the silent
 * garbage `String(value)` used to produce ("[object Object]").
 */
function serializeQueryValue(key: string, value: unknown, options: { method?: string | undefined; url?: string | undefined } = {}): string {
	if (value instanceof Date) {
		// An invalid date has no ISO text (`toISOString` throws a bare RangeError); refuse it like every other bad value.
		if (Number.isNaN(value.getTime())) {
			throw new ReelVaultValidationError(
				[
					{
						path: key,
						message: `Query parameter "${key}" must be a valid date`,
						value,
					},
				],
				options,
			);
		}

		return value.toISOString();
	}
	if (typeof value === "number") {
		if (!Number.isFinite(value)) {
			throw new ReelVaultValidationError(
				[
					{
						path: key,
						message: `Query parameter "${key}" must be a finite number`,
						value,
					},
				],
				options,
			);
		}

		return String(value);
	}
	if (typeof value === "string" || typeof value === "boolean" || typeof value === "bigint") {
		return String(value);
	}

	throw new ReelVaultValidationError(
		[
			{
				path: key,
				message: `Query parameter "${key}" must be a primitive value, a date, or an array of them`,
				value,
			},
		],
		options,
	);
}

/**
 * Appends every query entry to `params` through {@link serializeQueryValue}:
 * absent values are skipped, arrays repeat their key, and a non-finite number
 * (or any other unserialisable value) refuses with a `ReelVaultValidationError`
 * naming the parameter instead of reaching the wire as text.
 */
export function appendQueryParams(
	params: URLSearchParams,
	query: QueryParams,
	options: { method?: string | undefined; url?: string | undefined } = {},
): void {
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === null) continue;

		if (Array.isArray(value)) {
			for (const item of value) {
				if (item === undefined || item === null) continue;
				params.append(key, serializeQueryValue(key, item, options));
			}
		} else {
			params.set(key, serializeQueryValue(key, value, options));
		}
	}
}
