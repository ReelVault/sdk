import { isRetryableStatus, NetworkError, ReelVaultError, TimeoutError } from "./errors";
import { hasHeader, normalizeHeaders } from "./headers";
import { isIdempotentMethod } from "./request-key";
import type { HeadersInput } from "./types";

/**
 * Whether an error qualifies for a retry.
 */
export function isRetryableError(error: unknown): boolean {
	if (error instanceof ReelVaultError) return isRetryableStatus(error.status);

	if (error instanceof NetworkError || error instanceof TimeoutError) return true;

	return false;
}

export interface RetryDecision {
	enableRetry: boolean;
	retriesLeft: number;
	method: string;
	headers?: HeadersInput | undefined;
	signal?: AbortSignal | undefined;
}

/**
 * Full retry decision: feature flag, attempts left, method idempotency
 * (or an idempotency-key header) and whether the caller aborted the request.
 */
export function canRetry(error: unknown, options: RetryDecision): boolean {
	if (!options.enableRetry || options.retriesLeft <= 0) return false;

	if (options.signal?.aborted) return false;

	if (!isRetryableError(error)) return false;

	return isIdempotentMethod(options.method) || hasHeader(normalizeHeaders(options.headers), "idempotency-key");
}

/**
 * Largest delay a single `setTimeout` can carry: above 2^31-1 ms the timer
 * overflows to 1 ms (with a warning) instead of waiting, so a longer wait
 * must be served in chunks of at most this size.
 */
const MAX_TIMEOUT_MS = 2_147_483_647;

/** Waits `ms` in chunks of at most {@link MAX_TIMEOUT_MS}, or rejects with the abort reason as soon as `signal` aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(getAbortReason(signal));

			return;
		}

		let remaining = ms;
		let timer: ReturnType<typeof setTimeout> | undefined;
		function onAbort() {
			if (timer) clearTimeout(timer);
			if (signal) reject(getAbortReason(signal));
		}
		function schedule() {
			const chunk = Math.min(remaining, MAX_TIMEOUT_MS);
			timer = setTimeout(() => {
				remaining -= chunk;
				if (remaining > 0) {
					schedule();
				} else {
					signal?.removeEventListener("abort", onAbort);
					resolve();
				}
			}, chunk);
		}
		signal?.addEventListener("abort", onAbort, { once: true });
		schedule();
	});
}

/** True when `value` is a finite number (not NaN, not Infinity). */
export function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

/**
 * Delay before the next attempt. Honors the `Retry-After` header; otherwise
 * uses exponential backoff with a low starting base (200ms) and
 * ±20% jitter.
 */
export function getRetryDelay(attempt: number, retryAfterMs?: number): number {
	if (retryAfterMs !== undefined && retryAfterMs >= 0) {
		// Never earlier than the server asked for: the jitter only adds. The
		// server owns its rate-limit windows — the largest reach 15 minutes —
		// so its Retry-After is honored in full, with no client-side cap.
		return retryAfterMs + Math.abs(jitter(250));
	}

	const baseDelay = 200;
	const maxDelay = 5_000;
	const delay = Math.min(baseDelay * 2 ** attempt, maxDelay);

	return delay + jitter(delay * 0.2);
}

/**
 * Parses the `Retry-After` header (seconds or an HTTP date) into milliseconds.
 */
export function parseRetryAfter(value: string | null | undefined): number | undefined {
	if (!value) return undefined;

	const seconds = Number(value);
	if (isFiniteNumber(seconds)) return Math.max(0, seconds) * 1000;

	const date = new Date(value);
	if (!Number.isNaN(date.getTime())) return Math.max(0, date.getTime() - Date.now());

	return undefined;
}

export function getAbortReason(signal: AbortSignal): unknown {
	return signal.reason ?? new DOMException("Request aborted", "AbortError");
}

function jitter(max: number): number {
	return max * (Math.random() * 2 - 1);
}
