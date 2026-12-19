import { isStreamBody, shouldSetJsonContentType } from "./body";
import { isEmptyResponse, isJsonContentType, isTextContentType, looksLikeJson } from "./content";
import { NetworkError, NotModifiedError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "./errors";
import { hasHeader, mergeHeaders, normalizeHeaders } from "./headers";
import { ensureRequestId } from "./request-id";
import { createRequestKey, isReadMethod } from "./request-key";
import { canRetry, getAbortReason, getRetryDelay, parseRetryAfter, sleep } from "./retry";
import { TokenManager, TokenRefreshTimeoutError } from "./token-manager";
import type { HeadersInput, QueryParams, ResourceConfig } from "./types";
import { buildRequestUrl } from "./url";

export interface HttpRequestSpec {
	method?: string | undefined;
	path: string;
	query?: QueryParams | undefined;
	headers?: HeadersInput | undefined;
	body?: BodyInit | undefined;
	signal?: AbortSignal | undefined;
	skipRetry?: boolean | undefined;
	skipDeduplication?: boolean | undefined;
	timeout?: number | undefined;
}

/**
 * The one normalization of a retry/refresh counter, shared by the fetch
 * transport, the XHR upload loop and the client constructor: a finite number
 * stands as given (fractions included — the countdown reaches zero on its
 * own), a negative reads as `0`, and `NaN`/`Infinity`/non-numbers — whose
 * countdown would never reach zero — fall back to `fallback`.
 */
export function normalizeCount(value: unknown, fallback: number): number {
	if (typeof value !== "number" || !Number.isFinite(value)) return fallback;

	return Math.max(0, value);
}

/**
 * The one normalization of a timeout budget: a finite number stands as given
 * (`0` and negatives expire immediately, as a zero `setTimeout` does), and
 * `NaN`/`Infinity`/non-numbers fall back to `fallback`.
 */
export function normalizeTimeoutMs(value: unknown, fallback: number): number {
	if (typeof value !== "number" || !Number.isFinite(value)) return fallback;

	return value;
}

/**
 * Per-request timeout when neither the client nor the call sets one: 60 s,
 * long enough for the slow server operations the SDK documents (the first HLS
 * playlist can wait ~60 s on slow storage) while still bounding a dead request.
 */
export const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;

const STANDARD_METHODS: ReadonlySet<string> = new Set(["DELETE", "GET", "HEAD", "OPTIONS", "POST", "PUT"]);

/**
 * The platform normalization of a method a request interceptor substituted:
 * fetch and `XMLHttpRequest` send the standard methods in upper case whatever
 * the letter case supplied, and any other method as written, so only the
 * standard ones are upper-cased here before the method is sent or reported.
 * A method from the spec itself needs no such care: `resolve()` already
 * upper-cases it unconditionally, the SDK putting that token on the wire.
 */
export function normalizeStandardMethod(method: string): string {
	const upperCased = method.toUpperCase();

	return STANDARD_METHODS.has(upperCased) ? upperCased : method;
}

interface ResolvedSpec {
	method: string;
	url: string;
	headers: Record<string, string>;
	body?: BodyInit | undefined;
	signal?: AbortSignal | undefined;
	skipRetry?: boolean | undefined;
	timeout?: number | undefined;
}

/**
 * Response bodies are decoded by content type, but the caller owns the static
 * type `T`; the transport cannot verify that mapping at runtime, so decoded
 * values cross this single, documented boundary.
 */
function assertResponse<T>(_value: unknown, _witness?: Partial<T>): asserts _value is T {
	// Type-directed decode: see comment above.
}

/**
 * In-flight promises are tracked per request key, so a promise already tracked
 * for `key` is guaranteed to resolve to the same shape the current caller
 * expects.
 */
function assertPending<T>(_value: unknown, _witness?: Partial<T>): asserts _value is Promise<T> {
	// Type-directed dedup: see comment on assertResponse.
}

/**
 * One deduplicated caller's own copy of a shared result: objects and arrays
 * (parsed JSON) are cloned so mutating one caller's result cannot leak into
 * another's, while text, numbers, `Blob`s and errors pass through shared —
 * they are immutable or carry no caller-owned structure to mutate. A value
 * that cannot be cloned is handed back as-is rather than failing the read.
 */
function cloneSharedResult<T>(value: T): T {
	if (value === null || typeof value !== "object" || value instanceof Blob || value instanceof Error) return value;

	try {
		const cloned: unknown = structuredClone(value);
		assertResponse<T>(cloned);

		return cloned;
	} catch {
		return value;
	}
}

/**
 * One attempt's combined caller/timeout signal. The timer stays armed while
 * the response body is read: `consume` races every read against the deadline
 * (and aborts the fetch signal, which tears down a real body stream), so the
 * per-request timeout bounds headers and body together. `dispose` ends it.
 */
interface RequestDeadline {
	readonly signal: AbortSignal;
	readonly timedOut: boolean;
	dispose(): void;
	consume<T>(work: () => Promise<T>): Promise<T>;
}

/** Reads the aborted flag without the narrowing the pre-check above leaves behind. */
function isAborted(signal: AbortSignal | null | undefined): boolean {
	return signal?.aborted === true;
}

function createRequestDeadline(
	callerSignal: AbortSignal | null | undefined,
	timeoutMs: number,
	url: string,
	method: string,
	attempt: number,
): RequestDeadline {
	const controller = new AbortController();
	// Wrapped in an object: the timer mutates it from a callback, which
	// control-flow analysis cannot track through a plain local flag.
	const state = { timedOut: false, disposed: false };
	const abortFromCaller = () => controller.abort(callerSignal?.reason);
	callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
	const timeoutId = setTimeout(() => {
		state.timedOut = true;
		controller.abort();
	}, timeoutMs);
	// Read through a call: control-flow narrowing would otherwise keep believing
	// the flag the timer set from its callback is still false.
	const hasTimedOut = (): boolean => state.timedOut;

	return {
		signal: controller.signal,
		get timedOut() {
			return state.timedOut;
		},
		dispose() {
			if (state.disposed) return;
			state.disposed = true;
			clearTimeout(timeoutId);
			callerSignal?.removeEventListener("abort", abortFromCaller);
		},
		async consume<T>(work: () => Promise<T>): Promise<T> {
			if (hasTimedOut()) throw new TimeoutError(url, timeoutMs, undefined, { method, attempt });
			if (callerSignal?.aborted) throw getAbortReason(callerSignal);

			let rejectDeadline!: (error: unknown) => void;
			const deadlinePromise = new Promise<never>((_resolve, reject) => {
				rejectDeadline = reject;
			});
			const onAbort = () => rejectDeadline(new TimeoutError(url, timeoutMs, undefined, { method, attempt }));
			controller.signal.addEventListener("abort", onAbort, { once: true });
			try {
				return await Promise.race([work(), deadlinePromise]);
			} catch (error) {
				if (hasTimedOut()) {
					throw error instanceof TimeoutError
						? error
						: new TimeoutError(
								url,
								timeoutMs,
								error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error"),
								{ method, attempt },
							);
				}
				if (callerSignal && isAborted(callerSignal)) throw getAbortReason(callerSignal);

				throw error;
			} finally {
				controller.signal.removeEventListener("abort", onAbort);
			}
		},
	};
}

/**
 * The client's transport layer. Builds URLs, deduplicates concurrent GETs,
 * handles timeout/abort, interceptors, automatic token refresh, retry with
 * Retry-After, and resilient response/error parsing.
 */
export class HttpClient {
	private readonly config: ResourceConfig;
	// In-flight GETs shared across every resource of the client; an entry is
	// removed when its promise settles and the bodies are never retained.
	private readonly inflight = new Map<string, Promise<unknown>>();
	private readonly tokenManager: TokenManager;
	private readonly maxTokenRefreshAttempts: number;
	private readonly maxRetries: number;
	private readonly timeout: number;

	constructor(config: ResourceConfig | undefined) {
		if (!config?.baseUrl) {
			throw new ReelVaultValidationError([{ path: "baseUrl", message: "baseUrl is required", value: undefined }]);
		}
		this.config = config;
		this.tokenManager = new TokenManager();
		// Normalized here as well as in `ReelVaultClient`, so a transport built
		// directly with a raw config counts down the same bounded budgets.
		this.maxTokenRefreshAttempts = normalizeCount(config.maxTokenRefreshAttempts, 1);
		this.maxRetries = normalizeCount(config.maxRetries, 3);
		this.timeout = normalizeTimeoutMs(config.timeout, DEFAULT_REQUEST_TIMEOUT_MS);
	}

	getAccessToken(): string | undefined {
		return this.config.accessToken;
	}

	setAccessToken(token: string | undefined): void {
		this.config.accessToken = token;
	}

	/**
	 * Runs a request and returns the parsed response (JSON/text/blob).
	 * Concurrent GETs with the same key share one network request, and each
	 * caller — the first and every joiner — receives its own copy of an
	 * object or array result, so mutating one caller's result does not
	 * change another's; text, `Blob` and other non-object results pass
	 * through shared.
	 *
	 * The dedupe key is computed from the resolved request before request
	 * interceptors run, and only the first caller (the leader) runs its
	 * interceptor chain: a joiner receives the leader's transformed result
	 * and never runs its own. Request interceptors must therefore produce
	 * the same wire request for the same logical request — one that depends
	 * on the current time, a nonce or a per-call counter can make two
	 * identical GETs go out differently under one key, and the joiner
	 * silently inherits the leader's variant. The key also carries the
	 * resolved timeout and the retry policy, so a call that asked for a
	 * different `timeoutMs` or for no retries never joins a request running
	 * under another caller's budget.
	 */
	request<T>(options: HttpRequestSpec): Promise<T> {
		let spec: ResolvedSpec;
		try {
			spec = this.resolve(options);
		} catch (error) {
			// Serialization failures reject like every other request failure; the
			// `Promise` contract must not turn into a synchronous throw.
			return Promise.reject(error);
		}
		const read = isReadMethod(spec.method);
		// A caller's signal opts out of sharing an in-flight request (one caller's abort would fail the
		// others).
		const useDedup = read && !options.signal && !options.skipDeduplication;
		// Writes and caller-aborted reads never touch the in-flight map, so
		// building (and sorting) the key would be pure per-request overhead.
		const requestKey = useDedup
			? createRequestKey(spec.method, spec.url, spec.headers, this.config.accessToken, spec.timeout, spec.skipRetry)
			: "";

		if (useDedup) {
			const pending = this.inflight.get(requestKey);
			if (pending !== undefined) {
				assertPending<T>(pending);

				return pending.then((value) => cloneSharedResult(value));
			}
		}

		// Filled right after the request starts; the `finally` below runs after the first await.
		const tracked: { promise?: Promise<unknown> } = {};
		const promise = (async () => {
			try {
				const { response, deadline, method, attempt, url, requestId } = await this.run(spec, options.path);
				try {
					return await this.parseResponse<T>(response, url, deadline, method, attempt, requestId);
				} finally {
					deadline.dispose();
				}
			} finally {
				// Identity-checked: a newer request tracked under the same key stays.
				if (useDedup && tracked.promise && this.inflight.get(requestKey) === tracked.promise) this.inflight.delete(requestKey);
			}
		})();

		tracked.promise = promise;
		if (useDedup) {
			this.inflight.set(requestKey, promise);

			// The tracked promise keeps the shared original; the leader gets
			// its own copy of it like every joiner.
			return promise.then((value) => cloneSharedResult(value));
		}

		return promise;
	}

	/**
	 * Runs a request and returns the raw `Response` (body not parsed) — for
	 * streaming files or reading headers. The timeout covers the request up to
	 * the response headers only: the caller streams the body itself after this
	 * resolves, so no deadline bounds that read.
	 */
	requestRaw(options: HttpRequestSpec): Promise<Response> {
		let spec: ResolvedSpec;
		try {
			spec = this.resolve(options);
		} catch (error) {
			return Promise.reject(error);
		}

		return this.run(spec, options.path).then(({ response, deadline }) => {
			deadline.dispose();

			return response;
		});
	}

	/**
	 * The 401 decision for a transport that cannot go through `fetch` (the
	 * plugin-archive upload, which needs `XMLHttpRequest` upload progress):
	 * runs the same guarded refresh as `run` — shared `TokenManager`, the
	 * request's timeout budget and signal, and the configured
	 * `maxTokenRefreshAttempts` budget — and reports whether the caller
	 * should resend with the current token. The caller owns the counting
	 * (decrementing per resend, as `run` does); this only forwards the
	 * budget. A failed refresh throws the 401 with the refresh failure as
	 * its cause, exactly as a fetch request surfaces it.
	 */
	async resendAfterUnauthorized(
		error: ReelVaultError,
		options: {
			method: string;
			path: string;
			signal?: AbortSignal | undefined;
			timeoutMs: number;
			tokenSent: string | undefined;
			hasOwnAuthorization: boolean;
		},
	): Promise<boolean> {
		return await this.resolveUnauthorized(
			error,
			{ method: options.method, url: error.url, headers: {}, signal: options.signal, timeout: options.timeoutMs },
			options.path,
			options.tokenSent,
			options.hasOwnAuthorization,
			this.maxTokenRefreshAttempts,
			options.timeoutMs,
		);
	}

	private resolve(options: HttpRequestSpec): ResolvedSpec {
		// The method is normalized before the query serializes, so a query
		// refusal names the method the request meant to send.
		const method = (options.method ?? "GET").toUpperCase();
		const url = buildRequestUrl(this.config.baseUrl, options.path, options.query, { method });

		return {
			method,
			url,
			headers: normalizeHeaders(options.headers),
			body: options.body,
			signal: options.signal,
			skipRetry: options.skipRetry,
			timeout: options.timeout === undefined ? this.timeout : normalizeTimeoutMs(options.timeout, this.timeout),
		};
	}

	private async run(
		spec: ResolvedSpec,
		path: string,
	): Promise<{ response: Response; deadline: RequestDeadline; method: string; attempt: number; url: string; requestId: string }> {
		const maxRetries = spec.skipRetry ? 0 : this.maxRetries;
		const timeoutMs = spec.timeout ?? this.timeout;
		// One id per logical request, minted after the dedupe key: every retry and
		// token-refresh resend below carries it, and the errors report it when the
		// server echoes none back.
		const requestId = ensureRequestId(this.config.defaultHeaders, spec.headers);
		let refreshAttemptsLeft = this.maxTokenRefreshAttempts;
		// The retry decision reads the headers actually sent — client defaults
		// merged under the per-request ones, the same merge `sendOnce` makes —
		// so an `Idempotency-Key` configured on the client earns its retries
		// like a per-call one. A key a request interceptor adds per attempt is
		// not seen here: it does not promise the same key on the resend.
		const retryHeaders = mergeHeaders(this.config.defaultHeaders, spec.headers);
		// The attempt's effective signal (after request interceptors) governs
		// the retry decision, the backoff sleep and the refresh wait alike,
		// like the in-flight send: a substituted signal replaces the caller's
		// here too, not only on the wire.
		// The retry decision reads the attempt's effective method (after request
		// interceptors), like the signal: the method that was actually sent,
		// not the one the caller asked for before interceptors ran.
		const shouldRetry = (error: unknown, attempt: number, signal: AbortSignal | undefined, method: string): boolean =>
			attempt < maxRetries &&
			canRetry(error, {
				enableRetry: this.config.enableRetry,
				retriesLeft: maxRetries - attempt,
				method,
				headers: retryHeaders,
				signal,
			});
		// A stream body is consumed by the first send and cannot be rebuilt, so
		// neither a retry nor a token refresh may resend it: the caller gets the
		// original failure instead of a second attempt with an empty body.
		const canResendBody = !isStreamBody(spec.body);

		for (let attempt = 0; ; attempt++) {
			const tokenSent = this.config.accessToken;
			let response: Response;
			let deadline: RequestDeadline;
			let hasOwnAuthorization = false;
			// Holds the attempt's effective signal once the interceptors have
			// run, so it also governs when the send itself throws; until then
			// it falls back to the caller's signal.
			const attemptSignal: { signal: AbortSignal | undefined } = { signal: spec.signal };
			// Holds the attempt's effective method once the interceptors have
			// run, so the retry decision and the errors of this attempt report
			// the method that was sent; until then it is the caller's method.
			const attemptMethod: { method: string } = { method: spec.method };
			// Holds the attempt's effective URL once the interceptors have run,
			// so this attempt's HTTP errors report the address that was sent;
			// until then it is the resolved spec URL.
			const attemptUrl: { url: string } = { url: spec.url };
			try {
				const sent = await this.sendOnce(spec, timeoutMs, attemptSignal, attemptMethod, attemptUrl, attempt);
				response = sent.response;
				deadline = sent.deadline;
				hasOwnAuthorization = sent.hasOwnAuthorization;
			} catch (error) {
				if (canResendBody && shouldRetry(error, attempt, attemptSignal.signal, attemptMethod.method)) {
					await sleep(getRetryDelay(attempt), attemptSignal.signal);
					continue;
				}

				throw error;
			}

			// Ownership of the deadline moves to the caller only on the path that
			// hands back an unread body; every other path disposes it here.
			let transferred = false;
			try {
				if (response.status === 304) {
					throw new NotModifiedError(response.headers.get("etag") ?? undefined, attemptUrl.url, {
						method: attemptMethod.method,
						attempt,
					});
				}

				if (response.ok) {
					transferred = true;

					return { response, deadline, method: attemptMethod.method, attempt, url: attemptUrl.url, requestId };
				}

				let error: ReelVaultError;
				try {
					error = await this.parseError(response, attemptUrl.url, attempt, deadline, attemptMethod.method, requestId);
				} catch (bodyError) {
					// Reading the error body ran past the deadline (or the caller aborted).
					if (canResendBody && shouldRetry(bodyError, attempt, attemptSignal.signal, attemptMethod.method)) {
						await sleep(getRetryDelay(attempt), attemptSignal.signal);
						continue;
					}

					throw bodyError;
				}

				if (response.status === 401) {
					const retryWithFreshToken = await this.resolveUnauthorized(
						error,
						{ ...spec, signal: attemptSignal.signal, url: attemptUrl.url },
						path,
						tokenSent,
						hasOwnAuthorization,
						refreshAttemptsLeft,
						timeoutMs,
					);
					if (retryWithFreshToken && canResendBody) {
						refreshAttemptsLeft--;
						continue;
					}
				}

				if (canResendBody && shouldRetry(error, attempt, attemptSignal.signal, attemptMethod.method)) {
					const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
					await sleep(getRetryDelay(attempt, retryAfterMs), attemptSignal.signal);
					continue;
				}

				throw error;
			} finally {
				if (!transferred) deadline.dispose();
			}
		}
	}

	private async sendOnce(
		spec: ResolvedSpec,
		timeoutMs: number,
		attemptSignal: { signal: AbortSignal | undefined },
		attemptMethod: { method: string },
		attemptUrl: { url: string },
		attempt: number,
	): Promise<{ response: Response; hasOwnAuthorization: boolean; deadline: RequestDeadline }> {
		const requestHeaders = mergeHeaders(this.config.defaultHeaders, spec.headers);

		// An authorization header the caller set for this request (or as a default)
		// wins over the configured token; the token only fills the gap.
		const callerAuthorization = hasHeader(requestHeaders, "authorization");
		if (this.config.accessToken && !callerAuthorization) {
			requestHeaders.authorization = `Bearer ${this.config.accessToken}`;
		}

		if (shouldSetJsonContentType(spec.body) && !hasHeader(requestHeaders, "content-type")) {
			requestHeaders["content-type"] = "application/json";
		}

		let url = spec.url;
		let options: RequestInit = { method: spec.method, headers: requestHeaders, body: spec.body ?? null, signal: spec.signal ?? null };

		for (const interceptor of this.config.requestInterceptors) {
			const result = await interceptor(url, options);
			url = result.url;
			options = result.options;
		}

		// From here the address in effect is this attempt's reported URL, like
		// the signal and method below: `run` reads it for the HTTP errors and
		// the refresh timeout of this attempt.
		attemptUrl.url = url;

		// An interceptor may also supply the authorization. Anything other than the
		// configured token is the caller's own credential: refreshing the token
		// would resend this request with the same header.
		const sentAuthorization = normalizeHeaders(options.headers).authorization;
		const configuredAuthorization = this.config.accessToken ? `Bearer ${this.config.accessToken}` : undefined;
		const hasOwnAuthorization = callerAuthorization || (sentAuthorization !== undefined && sentAuthorization !== configuredAuthorization);

		// From here the signal in effect governs the attempt past the send too:
		// `run` reads it for the refresh wait and the retry backoff, including
		// when the send below throws.
		attemptSignal.signal = options.signal ?? undefined;
		// The method in effect likewise: `run` reads it for the retry decision
		// and the attempt's errors report it, including when the send throws.
		// A standard method supplied in lower case is upper-cased before the
		// send, so the fetcher, the transport's own `NetworkError` and every
		// later error report the form the platform puts on the wire; a
		// non-standard method goes out as written. An omitted (or empty) method
		// is the spec's own, set explicitly: left absent, the platform fetch
		// would send its default GET instead of the method this request means,
		// and the wire, the retry decision and the reports would part company.
		if (!options.method) {
			options = { ...options, method: spec.method };
		} else {
			const method = normalizeStandardMethod(options.method);
			if (method !== options.method) options = { ...options, method };
		}
		attemptMethod.method = options.method ?? spec.method;

		const sent = await this.fetchWithTimeout(url, options, timeoutMs, attemptMethod.method, attempt);
		let response = sent.response;
		try {
			for (const interceptor of this.config.responseInterceptors) {
				response = await interceptor(response);
			}
		} catch (error) {
			sent.deadline.dispose();
			throw error;
		}

		return { response, hasOwnAuthorization, deadline: sent.deadline };
	}

	private async fetchWithTimeout(
		url: string,
		options: RequestInit,
		timeoutMs: number,
		method: string,
		attempt: number,
	): Promise<{ response: Response; deadline: RequestDeadline }> {
		const callerSignal = options.signal;

		if (callerSignal?.aborted) throw getAbortReason(callerSignal);

		// The deadline stays armed past the headers: whoever reads the body
		// disposes it, and `consume` bounds every read by what remains of it.
		const deadline = createRequestDeadline(callerSignal, timeoutMs, url, method, attempt);
		try {
			const response = await this.config.fetcher(url, {
				...options,
				signal: deadline.signal,
				credentials: this.config.credentials,
				// Chromium refuses a stream request body without `duplex: "half"`; runtimes
				// that do not know the option ignore it. Safari has no stream request
				// bodies at all, so a stream body there still fails regardless.
				...(isStreamBody(options.body) ? { duplex: "half" } : {}),
			});

			return { response, deadline };
		} catch (error) {
			deadline.dispose();
			if (deadline.timedOut) {
				throw new TimeoutError(
					url,
					timeoutMs,
					error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error"),
					{ method, attempt },
				);
			}

			if (callerSignal?.aborted) throw getAbortReason(callerSignal);

			throw new NetworkError(
				"Network request failed",
				url,
				error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error"),
				method,
				attempt,
			);
		}
	}

	private async parseResponse<T>(
		response: Response,
		url: string,
		deadline: RequestDeadline,
		method: string,
		attempt: number,
		sentRequestId: string,
	): Promise<T> {
		if (isEmptyResponse(response)) {
			const empty: unknown = undefined;
			assertResponse<T>(empty);

			return empty;
		}

		const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
		if (isJsonContentType(contentType)) {
			const content = await deadline.consume(() => response.text());
			if (!content) {
				const empty: unknown = undefined;
				assertResponse<T>(empty);

				return empty;
			}

			try {
				const parsed: unknown = JSON.parse(content);
				assertResponse<T>(parsed);

				return parsed;
			} catch (cause) {
				// Keep the status, URL and request id a caller logs for any other failed response.
				const requestId = getRequestId(response) ?? sentRequestId;
				throw new ReelVaultError(
					response.status,
					"Invalid JSON response",
					content,
					url,
					requestId,
					{ method, attempt },
					cause instanceof Error ? cause : undefined,
				);
			}
		}

		if (isTextContentType(contentType)) {
			const text = await deadline.consume(() => response.text());
			assertResponse<T>(text);

			return text;
		}

		const blob = await deadline.consume(() => response.blob());
		assertResponse<T>(blob);

		return blob;
	}

	private async parseError(
		response: Response,
		url: string,
		attempt: number,
		deadline: RequestDeadline,
		method: string,
		sentRequestId: string,
	): Promise<ReelVaultError> {
		const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
		const text = await deadline.consume(() => response.text());
		let data: unknown = null;

		if (text) {
			if (isJsonContentType(contentType) || looksLikeJson(text)) {
				try {
					data = JSON.parse(text);
				} catch {
					data = text;
				}
			} else {
				data = text;
			}
		}

		// The server's echoed id is authoritative; the id the client sent covers a
		// server that ignores it and a cross-origin response whose header is hidden.
		const requestId = getRequestId(response) ?? sentRequestId;

		return new ReelVaultError(response.status, response.statusText, data, url, requestId, {
			method,
			attempt,
		});
	}

	/**
	 * Automatic token refresh after a 401 — only outside auth paths, behind a
	 * mutex for a single shared refresh with a bounded number of attempts. A
	 * request carrying its own authorization (per-request, as a default, or set
	 * by a request interceptor) is not healed by refreshing the configured
	 * token, so it skips the refresher entirely. Resolves true when the caller
	 * should resend (the token changed under it, or a refresh succeeded);
	 * throws the 401, with the refresh failure as its cause, when the refresh
	 * itself failed. The refresh runs under the request's timeout budget and
	 * the attempt's effective signal — the one in effect after the request
	 * interceptors, which the XHR upload passes the same way — so a
	 * refresher that never settles fails the 401 with a `TimeoutError` cause
	 * instead of hanging the request.
	 */
	private async resolveUnauthorized(
		error: ReelVaultError,
		spec: ResolvedSpec,
		path: string,
		tokenSent: string | undefined,
		hasOwnAuthorization: boolean,
		refreshAttemptsLeft: number,
		timeoutMs: number,
	): Promise<boolean> {
		if (
			!(this.config.accessToken && this.config.onTokenExpired) ||
			refreshAttemptsLeft <= 0 ||
			hasOwnAuthorization ||
			isAuthEndpoint(path)
		) {
			return false;
		}

		// Another request already refreshed the token this one was sent with: retry with the new one.
		if (this.config.accessToken !== tokenSent) return true;

		const refreshed = await this.tryRefreshToken(spec.signal, timeoutMs, spec.url, error.method, error.attempt);
		if (refreshed.token !== undefined) {
			this.setAccessToken(refreshed.token);

			return true;
		}

		if (refreshed.error !== undefined) {
			throw new ReelVaultError(
				error.status,
				error.statusText,
				error.data,
				error.url,
				error.requestId,
				{ method: error.method, attempt: error.attempt },
				refreshed.error instanceof Error
					? refreshed.error
					: new Error(typeof refreshed.error === "string" ? refreshed.error : "Token refresh failed"),
			);
		}

		return false;
	}

	private async tryRefreshToken(
		signal: AbortSignal | undefined,
		timeoutMs: number,
		url: string,
		method: string | undefined,
		attempt: number | undefined,
	): Promise<{ token: string | undefined; error: unknown }> {
		const refresher = this.config.onTokenExpired;
		if (!refresher) return { token: undefined, error: undefined };

		try {
			return { token: await this.tokenManager.refresh(refresher, signal, timeoutMs), error: undefined };
		} catch (error) {
			// An abandoned refresh surfaces as this request's timeout, with the
			// manager's abandonment kept as the cause underneath it.
			if (error instanceof TokenRefreshTimeoutError) {
				return { token: undefined, error: new TimeoutError(url, error.timeoutMs, error, { method, attempt }) };
			}

			return { token: undefined, error };
		}
	}
}

const AUTH_PATH_REGEX = /^\/auth(\/|$)/;

function isAuthEndpoint(path: string): boolean {
	return AUTH_PATH_REGEX.test(path);
}

function getRequestId(response: Response): string | undefined {
	return response.headers.get("x-request-id") ?? response.headers.get("request-id") ?? undefined;
}
