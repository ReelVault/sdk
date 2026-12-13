/**
 * A bodyless response (204/205, null body, or content-length 0).
 */
export function isEmptyResponse(response: Response): boolean {
	return response.status === 204 || response.status === 205 || response.body === null || response.headers.get("content-length") === "0";
}

export function isJsonContentType(contentType: string): boolean {
	return contentType.includes("json");
}

export function isTextContentType(contentType: string): boolean {
	return contentType.startsWith("text/") || contentType.includes("xml");
}

/**
 * Heuristic: true when the trimmed text starts with `{` or `[`, even if the content type says otherwise.
 */
export function looksLikeJson(text: string): boolean {
	const trimmed = text.trim();

	return trimmed.startsWith("{") || trimmed.startsWith("[");
}
