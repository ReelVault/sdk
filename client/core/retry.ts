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

/** The largest `Retry-After` the server can ask for, in milliseconds. */
const MAX_RETRY_AFTER_MS = 300_000;

/** Waits `ms`, or rejects with the abort reason as soon as `signal` aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(getAbortReason(signal));

			return;
		}

		const timer = setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		function onAbort() {
			clearTimeout(timer);
			if (signal) reject(getAbortReason(signal));
		}
		signal?.addEventListener("abort", onAbort, { once: true });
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
		// Never earlier than the server asked for: the jitter only adds. The cap
		// sits at the largest Retry-After the server can send (300s), so a
		// legitimate wait is honored in full instead of being cut to 30s.
		return Math.min(retryAfterMs, MAX_RETRY_AFTER_MS) + Math.abs(jitter(250));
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
