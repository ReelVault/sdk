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

/** Reads `filename*` (RFC 5987) first, then the plain `filename` of a Content-Disposition header. */
export function parseDownloadFilename(disposition: string | null): string | undefined {
	if (!disposition) return undefined;

	let plain: string | undefined;
	let extended: string | undefined;
	for (const directive of disposition.split(";").slice(1)) {
		const separator = directive.indexOf("=");
		if (separator < 0) continue;

		const name = directive.slice(0, separator).trim().toLowerCase();
		const value = directive.slice(separator + 1).trim();
		if (name === "filename" && plain === undefined) {
			plain = unquote(value);
		} else if (name === "filename*" && extended === undefined) {
			extended = decodeExtendedFilename(value);
		}
	}

	return extended ?? plain;
}

function unquote(value: string): string | undefined {
	const unquoted = value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;

	return unquoted || undefined;
}

function decodeExtendedFilename(value: string): string | undefined {
	const parts = value.split("'");
	if (parts.length < 3) return undefined;

	try {
		const decoded = decodeURIComponent(parts.slice(2).join("'"));

		return decoded || undefined;
	} catch {
		return undefined;
	}
}
