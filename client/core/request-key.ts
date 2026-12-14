const IDEMPOTENT_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);
const READ_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD"]);

/**
 * HTTP methods that are idempotent and safe to retry.
 */
export function isIdempotentMethod(method: string): boolean {
	return IDEMPOTENT_METHODS.has(method.toUpperCase());
}

/**
 * GET-like methods — the only ones eligible for dedup.
 */
export function isReadMethod(method: string): boolean {
	return READ_METHODS.has(method.toUpperCase());
}

/**
 * Dedup key. Deliberately excludes the body — dedup applies
 * only to GET requests, which carry no body. The resolved timeout and the
 * retry policy are part of the key: a shared request runs under its leader's
 * budget and retry policy, so calls that asked for a different timeout or
 * for no retries must not join it.
 */
export function createRequestKey(
	method: string,
	url: string,
	headers: Record<string, string>,
	accessToken: string | undefined,
	timeoutMs?: number,
	skipRetry?: boolean,
): string {
	const headerKey = JSON.stringify(sortObject(headers));

	return `${method}:${url}:${accessToken ?? ""}:${timeoutMs ?? ""}:${skipRetry ? "skip-retry" : "retry"}:${headerKey}`;
}

function sortObject(record: Record<string, string>): Record<string, string> {
	const result: Record<string, string> = {};
	for (const key of Object.keys(record).toSorted()) {
		const value = record[key];
		if (value !== undefined) result[key] = value;
	}

	return result;
}
