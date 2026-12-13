/** Bodies fetch sends unchanged: binary views and streams must never be JSON-stringified. */
function isBinaryOrStreamBody(body: unknown): body is BodyInit {
	return (
		body instanceof FormData ||
		body instanceof Blob ||
		body instanceof URLSearchParams ||
		body instanceof ArrayBuffer ||
		ArrayBuffer.isView(body) ||
		(typeof ReadableStream !== "undefined" && body instanceof ReadableStream)
	);
}

/**
 * Serializes the request body: objects → JSON, streams/binary → unchanged.
 */
export function serializeBody(body: unknown): BodyInit {
	if (typeof body === "string" || isBinaryOrStreamBody(body)) {
		return body;
	}

	return JSON.stringify(body);
}

export function shouldSetJsonContentType(body: BodyInit | null | undefined): boolean {
	return body !== undefined && body !== null && !isBinaryOrStreamBody(body);
}
