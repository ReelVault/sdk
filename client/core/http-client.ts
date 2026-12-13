import { shouldSetJsonContentType } from "./body";
import { isEmptyResponse, isJsonContentType, isTextContentType, looksLikeJson } from "./content";
import { NetworkError, NotModifiedError, ReelVaultError, TimeoutError } from "./errors";
import { hasHeader, mergeHeaders, normalizeHeaders } from "./headers";
import { createRequestKey, isReadMethod } from "./request-key";
import { canRetry, getAbortReason, getRetryDelay, parseRetryAfter, sleep } from "./retry";
import { TokenManager } from "./token-manager";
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

	constructor(config: ResourceConfig) {
		this.config = config;
		this.tokenManager = new TokenManager();
		this.maxTokenRefreshAttempts = config.maxTokenRefreshAttempts ?? 1;
	}

	getAccessToken(): string | undefined {
		return this.config.accessToken;
	}

	setAccessToken(token: string | undefined): void {
		this.config.accessToken = token;
	}

	/**
	 * Runs a request and returns the parsed response (JSON/text/blob).
	 * Concurrent GETs with the same key are deduplicated.
	 */
	request<T>(options: HttpRequestSpec): Promise<T> {
		const spec = this.resolve(options);
		const read = isReadMethod(spec.method);
		// A caller's signal opts out of sharing an in-flight request (one caller's abort would fail the
		// others).
		const useDedup = read && !options.signal && !options.skipDeduplication;
		// Writes and caller-aborted reads never touch the in-flight map, so
		// building (and sorting) the key would be pure per-request overhead.
		const requestKey = useDedup ? createRequestKey(spec.method, spec.url, spec.headers, this.config.accessToken) : "";

		if (useDedup) {
			const pending = this.inflight.get(requestKey);
			if (pending !== undefined) {
				assertPending<T>(pending);

				return pending;
			}
		}

		// Filled right after the request starts; the `finally` below runs after the first await.
		const tracked: { promise?: Promise<unknown> } = {};
		const promise = (async () => {
			try {
				const response = await this.run(spec, options.path);
				const data = await this.parseResponse<T>(response, spec.url);

				return data;
			} finally {
				// Identity-checked: a newer request tracked under the same key stays.
				if (useDedup && tracked.promise && this.inflight.get(requestKey) === tracked.promise) this.inflight.delete(requestKey);
			}
		})();

		tracked.promise = promise;
		if (useDedup) {
			this.inflight.set(requestKey, promise);
		}

		return promise;
	}

	/**
	 * Runs a request and returns the raw `Response` (body not parsed) — for
	 * streaming files or reading headers.
	 */
	requestRaw(options: HttpRequestSpec): Promise<Response> {
		const spec = this.resolve(options);

		return this.run(spec, options.path);
	}

	private resolve(options: HttpRequestSpec): ResolvedSpec {
		const url = buildRequestUrl(this.config.baseUrl, options.path, options.query);

		return {
			method: (options.method ?? "GET").toUpperCase(),
			url,
			headers: normalizeHeaders(options.headers),
			body: options.body,
			signal: options.signal,
			skipRetry: options.skipRetry,
			timeout: options.timeout,
		};
	}

	private async run(spec: ResolvedSpec, path: string): Promise<Response> {
		const maxRetries = spec.skipRetry ? 0 : this.config.maxRetries;
		const timeoutMs = spec.timeout ?? this.config.timeout;
		let refreshAttemptsLeft = this.maxTokenRefreshAttempts;
		const shouldRetry = (error: unknown, attempt: number): boolean =>
			attempt < maxRetries &&
			canRetry(error, {
				enableRetry: this.config.enableRetry,
				retriesLeft: maxRetries - attempt,
				method: spec.method,
				headers: spec.headers,
				signal: spec.signal,
			});

		for (let attempt = 0; ; attempt++) {
			const tokenSent = this.config.accessToken;
			let response: Response;
			let hasOwnAuthorization = false;
			try {
				const sent = await this.sendOnce(spec, timeoutMs);
				response = sent.response;
				hasOwnAuthorization = sent.hasOwnAuthorization;
			} catch (error) {
				if (shouldRetry(error, attempt)) {
					await sleep(getRetryDelay(attempt), spec.signal);
					continue;
				}

				throw error;
			}

			if (response.status === 304) {
				throw new NotModifiedError(response.headers.get("etag") ?? undefined, spec.url, { method: spec.method, attempt });
			}

			if (response.ok) {
				return response;
			}

			const error = await this.parseError(response, spec, attempt);

			// Automatic token refresh — only outside auth paths, behind a mutex for a
			// single shared refresh with a bounded number of attempts. A request
			// carrying its own authorization (per-request, as a default, or set by
			// a request interceptor) is not healed by refreshing the configured
			// token, so it skips the refresher entirely.
			if (
				response.status === 401 &&
				this.config.accessToken &&
				this.config.onTokenExpired &&
				refreshAttemptsLeft > 0 &&
				!hasOwnAuthorization &&
				!isAuthEndpoint(path)
			) {
				// Another request already refreshed the token this one was sent with: retry with the new one.
				if (this.config.accessToken !== tokenSent) {
					refreshAttemptsLeft--;
					continue;
				}

				const refreshed = await this.tryRefreshToken();
				if (refreshed !== undefined) {
					this.setAccessToken(refreshed);
					refreshAttemptsLeft--;
					continue;
				}

				throw error;
			}

			if (shouldRetry(error, attempt)) {
				const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
				await sleep(getRetryDelay(attempt, retryAfterMs), spec.signal);
				continue;
			}

			throw error;
		}
	}

	private async sendOnce(spec: ResolvedSpec, timeoutMs: number): Promise<{ response: Response; hasOwnAuthorization: boolean }> {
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

		// An interceptor may also supply the authorization. Anything other than the
		// configured token is the caller's own credential: refreshing the token
		// would resend this request with the same header.
		const sentAuthorization = normalizeHeaders(options.headers).authorization;
		const configuredAuthorization = this.config.accessToken ? `Bearer ${this.config.accessToken}` : undefined;
		const hasOwnAuthorization = callerAuthorization || (sentAuthorization !== undefined && sentAuthorization !== configuredAuthorization);

		let response = await this.fetchWithTimeout(url, options, timeoutMs);

		for (const interceptor of this.config.responseInterceptors) {
			response = await interceptor(response);
		}

		return { response, hasOwnAuthorization };
	}

	private async fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
		const controller = new AbortController();
		const callerSignal = options.signal;
		// Wrapped in an object: the timer mutates it from a callback, which
		// control-flow analysis cannot track through a plain local flag.
		const timeoutState = { timedOut: false };
		const abortFromCaller = () => controller.abort(callerSignal?.reason);

		if (callerSignal?.aborted) throw getAbortReason(callerSignal);

		callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
		const timeoutId = setTimeout(() => {
			timeoutState.timedOut = true;
			controller.abort();
		}, timeoutMs);

		try {
			return await this.config.fetcher(url, {
				...options,
				signal: controller.signal,
				credentials: this.config.credentials,
			});
		} catch (error) {
			if (timeoutState.timedOut) {
				throw new TimeoutError(url, timeoutMs, error instanceof Error ? error : undefined);
			}

			if (callerSignal?.aborted) throw getAbortReason(callerSignal);

			throw new NetworkError(
				"Network request failed",
				url,
				error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error"),
				options.method,
			);
		} finally {
			clearTimeout(timeoutId);
			callerSignal?.removeEventListener("abort", abortFromCaller);
		}
	}

	private async parseResponse<T>(response: Response, url: string): Promise<T> {
		if (isEmptyResponse(response)) {
			const empty: unknown = undefined;
			assertResponse<T>(empty);

			return empty;
		}

		const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
		if (isJsonContentType(contentType)) {
			const content = await response.text();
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
				const requestId = getRequestId(response);
				throw new ReelVaultError(
					response.status,
					"Invalid JSON response",
					content,
					url,
					requestId,
					{},
					cause instanceof Error ? cause : undefined,
				);
			}
		}

		if (isTextContentType(contentType)) {
			const text = await response.text();
			assertResponse<T>(text);

			return text;
		}

		const blob = await response.blob();
		assertResponse<T>(blob);

		return blob;
	}

	private async parseError(response: Response, spec: ResolvedSpec, attempt: number): Promise<ReelVaultError> {
		const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
		const text = await response.text();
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

		const requestId = getRequestId(response);

		return new ReelVaultError(response.status, response.statusText, data, spec.url, requestId, {
			method: spec.method,
			attempt,
		});
	}

	private async tryRefreshToken(): Promise<string | undefined> {
		const refresher = this.config.onTokenExpired;
		if (!refresher) return undefined;

		try {
			return await this.tokenManager.refresh(refresher);
		} catch {
			return undefined;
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
