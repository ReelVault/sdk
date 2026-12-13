/**
 * Serializes the request body: objects → JSON, streams/binary → unchanged.
 */
export function serializeBody(body: unknown): BodyInit {
	if (
		body instanceof FormData ||
		body instanceof Blob ||
		body instanceof URLSearchParams ||
		typeof body === "string" ||
		body instanceof ArrayBuffer
	) {
		return body;
	}

	return JSON.stringify(body);
}

export function shouldSetJsonContentType(body: BodyInit | null | undefined): boolean {
	return (
		body !== undefined &&
		body !== null &&
		!(body instanceof FormData) &&
		!(body instanceof Blob) &&
		!(body instanceof URLSearchParams) &&
		!(body instanceof ArrayBuffer)
	);
}
