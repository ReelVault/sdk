import { ReelVaultValidationError } from "./errors";
import type { QueryParams } from "./types";

const TRAILING_SLASH_REGEX = /\/+$/;

/** Schemes a ReelVault server address may use. */
const HTTP_SCHEMES = new Set(["http:", "https:"]);

/**
 * Characters the URL parser or IDNA silently removes, rewrites or encodes —
 * controls, lone surrogates, whitespace and the default-ignorable format
 * characters (zero-width and bidi marks, soft hyphens, variation selectors,
 * non-BMP format characters, ...). Unicode property escapes scan code points,
 * so astral characters and future members of the same categories are covered
 * without extending a hand-maintained list.
 */
const UNUSABLE_BASE_CHARS_REGEX = /[\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}\s]/u;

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

/** Normalized bases kept by {@link normalizedBaseOf}; callers switch between a handful of servers at most. */
const MAX_NORMALIZED_BASE_ENTRIES = 16;
const normalizedBases = new Map<string, string>();

/**
 * The normalized base address, without trailing slashes. A functional
 * `baseUrl` is only known here, so the resolved value is checked at every use:
 * it must be a non-empty string parseable as an absolute URL, the same rule the
 * synchronous builders always applied through `new URL`. Anything else —
 * an empty or relative text base, or a getter answering `undefined`, `null`
 * or a non-string — refuses with a `baseUrl` validation error instead of a
 * bare `TypeError` at the first request or a relative address reaching the
 * fetcher. A getter that throws its own error propagates it unchanged.
 * The parser itself is the single source of truth: the padding is trimmed
 * once, then `new URL` normalizes the address (scheme and host case, default
 * ports, IDNA/punycode, percent-encoding and dot segments in a path prefix)
 * and the serialized result is what every builder concatenates onto. The
 * normalized result is cached by the resolved string, so a text base (or an
 * unchanged getter result) parses once instead of on every request. That
 * keeps the synchronous URL builders and the request-string builder on the
 * same address even for inputs the parser rewrites instead of rejecting.
 * What survives parsing must still be an http(s) URL with no garbage:
 * characters the parser or IDNA would drop (controls, whitespace, zero-width
 * and bidi marks, non-BMP format characters) refuse before parsing; a
 * non-http(s) scheme, a backslash (read as a path separator on special
 * schemes), a query, a fragment (the `/v1` suffix would be swallowed into it)
 * or userinfo (the URL carries no credentials; they would leak into every
 * link, socket URL and error) refuse too.
 */
/** Refuses a base address without echoing it: the echoed value would put any credentials the base carries into every serialized error. */
function refuseBaseUrl(): never {
	throw new ReelVaultValidationError([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL", value: undefined }]);
}

function baseOf(baseUrl: string | (() => string)): string {
	const base = typeof baseUrl === "function" ? baseUrl() : baseUrl;

	if (typeof base !== "string") refuseBaseUrl();

	return normalizedBaseOf(base);
}

function normalizedBaseOf(base: string): string {
	const cached = normalizedBases.get(base);
	if (cached !== undefined) return cached;

	const trimmed = trimParserPadding(base);
	if (UNUSABLE_BASE_CHARS_REGEX.test(trimmed)) refuseBaseUrl();

	let parsed: URL;
	try {
		parsed = new URL(trimmed);
	} catch {
		return refuseBaseUrl();
	}

	if (!HTTP_SCHEMES.has(parsed.protocol) || trimmed.includes("\\")) refuseBaseUrl();
	if (parsed.href.includes("?") || parsed.href.includes("#")) refuseBaseUrl();
	if (parsed.username !== "" || parsed.password !== "") refuseBaseUrl();

	const normalized = parsed.href.replace(TRAILING_SLASH_REGEX, "");
	if (normalizedBases.size >= MAX_NORMALIZED_BASE_ENTRIES) {
		const oldest = normalizedBases.keys().next().value;
		if (oldest !== undefined) normalizedBases.delete(oldest);
	}
	normalizedBases.set(base, normalized);

	return normalized;
}

/**
 * Builds the final versioned API URL from the base address and the resource path.
 * A path prefix on the base (a server behind `https://host/reelvault`) is kept.
 */
export function buildUrl(baseUrl: string | (() => string), path: string): URL {
	return new URL(`${baseOf(baseUrl)}/v1${path}`);
}

/**
 * String form of {@link buildUrl}. The address is built by plain concatenation
 * instead of round-tripping through the URL parser on every request; the
 * normalized base is cached by {@link baseOf}, and the query is serialized
 * with `URLSearchParams`, so its encoding is unchanged.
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
