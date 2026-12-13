import type { HeadersInput } from "./types";

/**
 * Normalizes any supported header input to a plain `Record<string, string>`.
 */
export function normalizeHeaders(headers?: HeadersInput): Record<string, string> {
	if (!headers) return {};

	const result: Record<string, string> = {};

	if (headers instanceof Headers) {
		headers.forEach((value, key) => {
			result[key] = value;
		});
	} else if (headers instanceof Map) {
		headers.forEach((value, key) => {
			result[key] = value;
		});
	} else if (Array.isArray(headers)) {
		headers.forEach(([key, value]) => {
			result[key] = value;
		});
	} else {
		Object.assign(result, headers);
	}

	return result;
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
