import type { HeadersInput } from "./types";

/**
 * Normalizes any supported header input to a plain `Record<string, string>`
 * with lower-cased keys, so two spellings of one header cannot coexist. When
 * an input carries the same header twice under different cases, the later
 * entry wins.
 */
export function normalizeHeaders(headers?: HeadersInput): Record<string, string> {
	if (!headers) return {};

	const result: Record<string, string> = {};
	const set = (key: string, value: string) => {
		result[key.toLowerCase()] = value;
	};

	if (headers instanceof Headers) {
		headers.forEach((value, key) => {
			set(key, value);
		});
	} else if (headers instanceof Map) {
		headers.forEach((value, key) => {
			set(key, value);
		});
	} else if (Array.isArray(headers)) {
		headers.forEach(([key, value]) => {
			set(key, value);
		});
	} else {
		for (const [key, value] of Object.entries(headers)) set(key, value);
	}

	return result;
}

/**
 * Merges header records left to right with case-insensitive keys: a later
 * source replaces an earlier spelling of the same header instead of sitting
 * next to it.
 */
export function mergeHeaders(...sources: Array<Record<string, string>>): Record<string, string> {
	const result: Record<string, string> = {};
	for (const source of sources) {
		for (const [key, value] of Object.entries(source)) result[key.toLowerCase()] = value;
	}

	return result;
}

/**
 * Reads the value of `name`, ignoring case; `undefined` when `headers` has no such header.
 */
export function getHeader(headers: Record<string, string>, name: string): string | undefined {
	const lower = name.toLowerCase();
	for (const [key, value] of Object.entries(headers)) {
		if (key.toLowerCase() === lower) return value;
	}

	return undefined;
}

/**
 * Checks whether `headers` contains `name`, ignoring case.
 */
export function hasHeader(headers: Record<string, string>, name: string): boolean {
	if (Object.hasOwn(headers, name)) return true;

	const lower = name.toLowerCase();
	for (const key in headers) {
		if (key.toLowerCase() === lower) return true;
	}

	return false;
}
