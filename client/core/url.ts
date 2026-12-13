import type { QueryParams } from "./types";

const TRAILING_SLASH_REGEX = /\/$/;

/**
 * Encodes one value as a single path segment. An id containing "/" must not
 * become two segments, and "?" or "#" must not start a query or fragment.
 */
export function encodePathSegment(value: string | number): string {
	return encodeURIComponent(String(value));
}

function baseOf(baseUrl: string | (() => string)): string {
	const base = typeof baseUrl === "function" ? baseUrl() : baseUrl;

	return base.replace(TRAILING_SLASH_REGEX, "");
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
export function buildRequestUrl(baseUrl: string | (() => string), path: string, query?: QueryParams): string {
	const url = `${baseOf(baseUrl)}/v1${path}`;
	if (query === undefined) return url;

	const params = new URLSearchParams();
	appendParams(params, query);
	const search = params.toString();
	if (search === "") return url;

	return `${url}${url.includes("?") ? "&" : "?"}${search}`;
}

function appendParams(params: URLSearchParams, query: QueryParams): void {
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === null) continue;

		if (Array.isArray(value)) {
			for (const item of value) params.append(key, String(item));
		} else {
			params.set(key, String(value));
		}
	}
}
