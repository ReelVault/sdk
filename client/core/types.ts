export type QueryParams = object;

export type HeadersInput = HeadersInit | Record<string, string> | Map<string, string>;

export type Fetcher = (url: string, options: RequestInit) => Promise<Response>;

export type RequestInterceptor = (
	url: string,
	options: RequestInit,
) => Promise<{ url: string; options: RequestInit }> | { url: string; options: RequestInit };

export type ResponseInterceptor = (response: Response) => Promise<Response> | Response;

/**
 * Per-request transport options, accepted as the trailing argument of the
 * resource methods (merged into the methods that already take an options
 * object). Every field is optional; omitting the object changes nothing.
 */
export interface RequestOptions {
	/** Aborts this request (and its retries) when the signal fires. */
	signal?: AbortSignal | undefined;
	/**
	 * Timeout for this request in milliseconds, replacing the configured
	 * `timeout`. A finite value stands as given — `0` and negatives expire
	 * immediately; `NaN`/`Infinity` fall back to the configured timeout.
	 */
	timeoutMs?: number | undefined;
	/** Headers for this request; they win over the client's default headers. */
	headers?: HeadersInput | undefined;
}

export interface ClientConfig {
	baseUrl: string | (() => string);
	/**
	 * Custom fetch implementation. Defaults to global fetch.
	 */
	fetcher?: Fetcher | undefined;
	/**
	 * Default headers for every request.
	 */
	headers?: HeadersInput | undefined;
	/**
	 * Access token added as a Bearer authorization header.
	 */
	accessToken?: string | undefined;
	/**
	 * Called after a 401 response to obtain a replacement access token. Receives
	 * the failing request's abort signal when it had one, so a refresh can stop
	 * with its caller; refreshers that take no argument are unaffected.
	 *
	 * Concurrent 401s share one refresh, governed by the first caller's signal
	 * and timeout budget: aborting a later waiter does not cancel the refresh
	 * for the others, but aborting (or timing out) the first caller rejects
	 * the shared refresh for every waiter, each of which then fails its 401
	 * with that rejection as the cause. A refresh that passes its budget is
	 * abandoned — the next 401 starts a new refresh even if the abandoned
	 * refresher is still running, and its late result is ignored — so a
	 * refresher that never settles fails with a timeout instead of hanging
	 * every later request.
	 */
	onTokenExpired?: ((signal?: AbortSignal) => Promise<string> | string) | undefined;
	/**
	 * Request interceptors executed before each network request.
	 */
	requestInterceptors?: RequestInterceptor[] | undefined;
	/**
	 * Response interceptors executed after each network response.
	 */
	responseInterceptors?: ResponseInterceptor[] | undefined;
	/**
	 * Enable automatic retry for transient failures. Defaults to true.
	 */
	enableRetry?: boolean | undefined;
	/**
	 * Maximum retry count. Defaults to 3. A finite value stands as given
	 * (fractions included — the count reaches zero on its own), a negative
	 * reads as 0, and `NaN`/`Infinity`/non-numbers fall back to 3 instead of
	 * retrying forever.
	 */
	maxRetries?: number | undefined;
	/**
	 * Per-request timeout in milliseconds. Defaults to 60000. A finite value
	 * stands as given — `0` and negatives expire immediately; `NaN` and
	 * `Infinity` fall back to 60000.
	 */
	timeout?: number | undefined;
	/**
	 * Fetch credentials mode. Use `include` for cross-origin cookie sessions.
	 */
	credentials?: RequestCredentials | undefined;
	/**
	 * How many times a 401 response may trigger a token refresh for a single
	 * request. Defaults to 1. A finite negative value reads as 0; `NaN`,
	 * `Infinity` and non-numbers fall back to 1 instead of refreshing forever.
	 */
	maxTokenRefreshAttempts?: number | undefined;
}

/**
 * Internal configuration shared by all resource clients.
 */
export interface ResourceConfig {
	baseUrl: string | (() => string);
	fetcher: Fetcher;
	defaultHeaders: Record<string, string>;
	accessToken?: string | undefined;
	onTokenExpired?: ((signal?: AbortSignal) => Promise<string> | string) | undefined;
	requestInterceptors: RequestInterceptor[];
	responseInterceptors: ResponseInterceptor[];
	enableRetry: boolean;
	maxRetries: number;
	timeout: number;
	credentials: RequestCredentials;
	maxTokenRefreshAttempts?: number | undefined;
}
