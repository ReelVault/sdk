import { safeUuid } from "@sdk/common/uuid";

import { getHeader, mergeHeaders } from "./headers";

const REQUEST_ID_HEADER = "x-request-id";
/** The shape the server accepts (`request-id.utils.ts`). */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * The request id this request goes out with: a caller-supplied id when it
 * matches the `[A-Za-z0-9._-]{1,64}` shape the server accepts, or a fresh
 * UUID otherwise. The caller id is read from the merged headers (per-request
 * headers win over the defaults, the later spelling wins, as in
 * `mergeHeaders`), so an empty or malformed value is replaced instead of
 * being sent and echoed back in errors. A fresh id is added to the
 * per-request headers under its canonical lower-case name. Called once per
 * logical request, so every retry and token-refresh resend carries the same
 * id and server logs stay correlatable.
 */
export function ensureRequestId(defaultHeaders: Record<string, string>, headers: Record<string, string>): string {
	const callerId = getHeader(mergeHeaders(defaultHeaders, headers), REQUEST_ID_HEADER);
	if (callerId !== undefined && REQUEST_ID_PATTERN.test(callerId)) return callerId;

	const requestId = safeUuid();
	headers[REQUEST_ID_HEADER] = requestId;

	return requestId;
}
