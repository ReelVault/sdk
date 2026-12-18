import { safeUuid } from "@sdk/common/uuid";
import { getHeader } from "./headers";

const REQUEST_ID_HEADER = "x-request-id";

/**
 * The request id this request goes out with: the caller's own (per-request
 * headers first, then the client defaults), or a fresh UUID added to the
 * per-request headers. The server accepts `[A-Za-z0-9._-]{1,64}`
 * (`request-id.utils.ts`), which a UUID matches, and generates its own for
 * anything else. Called once per logical request, so every retry and
 * token-refresh resend carries the same id and server logs stay correlatable.
 */
export function ensureRequestId(defaultHeaders: Record<string, string>, headers: Record<string, string>): string {
	const callerId = getHeader(headers, REQUEST_ID_HEADER) ?? getHeader(defaultHeaders, REQUEST_ID_HEADER);
	if (callerId !== undefined) return callerId;

	const requestId = safeUuid();
	headers[REQUEST_ID_HEADER] = requestId;

	return requestId;
}
