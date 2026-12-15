import { serializeBody } from "./body";
import { type ReelVaultError, ReelVaultValidationError } from "./errors";
import { mergeHeaders, normalizeHeaders } from "./headers";
import { HttpClient, type HttpRequestSpec } from "./http-client";
import type { HeadersInput, QueryParams, RequestOptions, ResourceConfig } from "./types";
import { buildRequestUrl, buildUrl, encodePathSegment } from "./url";
import { assertValidPath } from "./validation";

/** Options of a request that may carry a body. */
interface WriteOptions {
	body?: unknown;
	query?: QueryParams | undefined;
	headers?: HeadersInput | undefined;
	signal?: AbortSignal | undefined;
	timeout?: number | undefined;
	skipRetry?: boolean | undefined;
	requestOptions?: RequestOptions | undefined;
}

export abstract class BaseResource {
	protected readonly config: ResourceConfig;
	private readonly http: HttpClient;

	constructor(config: ResourceConfig, http?: HttpClient) {
		this.config = config;
		this.http = http ?? new HttpClient(config);
	}

	/**
	 * Absolute URL of an API path, for links the caller opens itself (players, downloads, sockets).
	 * The URL carries no credentials: opening it requires the session cookie — a same-origin
	 * browser sends it automatically, while a cross-origin or native caller must attach the
	 * `Cookie` (or `Authorization`) header itself when it opens the URL. Cast links are the
	 * exception: the link in the path is the credential, so no cookie is needed there.
	 * A path with a missing parameter (an empty id, one that cannot be encoded) throws
	 * `ReelVaultValidationError` synchronously, like every other synchronous URL builder.
	 */
	protected apiUrl(path: string): URL {
		assertValidPath(path, { url: this.urlForValidation(path) });

		return buildUrl(this.config.baseUrl, path);
	}

	/**
	 * The address a refusal names: the request URL without its query (the same
	 * string `resolve()` would build), or nothing when the configured base
	 * cannot form one — a broken base must not mask the validation refusal.
	 * Protected so a resource with its own pre-request guard (plugin paths)
	 * names the attempted address the same way.
	 */
	protected urlForValidation(path: string): string | undefined {
		try {
			return buildRequestUrl(this.config.baseUrl, path);
		} catch {
			return undefined;
		}
	}

	/**
	 * The shared 401 refresh decision for a request lifecycle that does not go
	 * through the transport (an `XMLHttpRequest` upload): resolves whether the
	 * caller should resend once, and throws the 401 with a failed refresh as
	 * its cause when the refresh itself fails.
	 */
	protected resendAfterUnauthorized(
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
		return this.http.resendAfterUnauthorized(error, options);
	}

	/** Encodes one id or key as a single path segment; use it for every `${param}` in a path. */
	protected segment(value: string | number): string {
		return encodePathSegment(value);
	}

	/**
	 * Merges a call's own headers with the per-request `RequestOptions`
	 * headers, the per-request ones winning case-insensitively. Both absent
	 * stays `undefined` so the transport still sees no explicit headers.
	 */
	protected mergeCallHeaders(
		headers: HeadersInput | undefined,
		requestHeaders: HeadersInput | undefined,
	): Record<string, string> | undefined {
		if (headers === undefined && requestHeaders === undefined) return undefined;

		return mergeHeaders(normalizeHeaders(headers), normalizeHeaders(requestHeaders));
	}

	/**
	 * Resolves the transport fields of one request from its explicit options
	 * and its per-request `RequestOptions`: an explicit `signal`/`timeout`
	 * wins, otherwise the per-request one supplies the value; explicit
	 * headers merge with the per-request ones (the per-request ones winning,
	 * via `mergeCallHeaders`), and with no explicit headers the per-request
	 * ones pass through untouched.
	 */
	private resolveTransportOptions(
		explicit: {
			headers?: HeadersInput | undefined;
			signal?: AbortSignal | null | undefined;
			timeout?: number | undefined;
		},
		requestOptions: RequestOptions | undefined,
	): { headers: HeadersInput | undefined; signal: AbortSignal | undefined; timeout: number | undefined } {
		return {
			headers: explicit.headers === undefined ? requestOptions?.headers : this.mergeCallHeaders(explicit.headers, requestOptions?.headers),
			signal: explicit.signal ?? requestOptions?.signal,
			timeout: explicit.timeout ?? requestOptions?.timeoutMs,
		};
	}

	/**
	 * Validates the path. Errors are returned as a rejected promise, never
	 * synchronously, so the `Promise` contract holds for callers.
	 * Payload validation lives on the server — the client is a thin transport.
	 */
	private rejectOnInvalid(path: string, method: string): Error | undefined {
		try {
			assertValidPath(path, { method, url: this.urlForValidation(path) });
		} catch (error) {
			return error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error");
		}

		return undefined;
	}

	/**
	 * Low-level HTTP request with full control (retry, dedup, timeout).
	 * Returns the parsed response.
	 */
	protected request<T>(
		path: string,
		options: RequestInit & {
			query?: QueryParams | undefined;
			skipRetry?: boolean | undefined;
			timeout?: number | undefined;
			requestOptions?: RequestOptions | undefined;
		} = {},
	): Promise<T> {
		const { query, skipRetry, timeout, requestOptions, ...fetchOptions } = options;
		const transport = this.resolveTransportOptions({ headers: fetchOptions.headers, signal: fetchOptions.signal, timeout }, requestOptions);

		return this.sendValidated<T>(fetchOptions.method ?? "GET", path, () => ({
			query,
			headers: transport.headers,
			body: fetchOptions.body ?? undefined,
			signal: transport.signal,
			timeout: transport.timeout,
			skipRetry,
		}));
	}

	protected _get<T>(
		path: string,
		options?: {
			query?: QueryParams | undefined;
			headers?: HeadersInput | undefined;
			signal?: AbortSignal | undefined;
			timeout?: number | undefined;
			skipRetry?: boolean | undefined;
			requestOptions?: RequestOptions | undefined;
		},
	): Promise<T> {
		return this.sendValidated<T>("GET", path, () => ({
			query: options?.query,
			...this.resolveTransportOptions(options ?? {}, options?.requestOptions),
			skipRetry: options?.skipRetry,
		}));
	}

	protected _post<T>(path: string, options: WriteOptions = {}): Promise<T> {
		return this.send<T>("POST", path, options);
	}

	protected _put<T>(path: string, options: WriteOptions = {}): Promise<T> {
		return this.send<T>("PUT", path, options);
	}

	protected _patch<T>(path: string, options: WriteOptions = {}): Promise<T> {
		return this.send<T>("PATCH", path, options);
	}

	protected _delete<T>(path: string, options: WriteOptions = {}): Promise<T> {
		return this.send<T>("DELETE", path, options);
	}

	/** The one write path: serialize the body, then send. */
	private send<T>(method: string, path: string, options: WriteOptions): Promise<T> {
		return this.sendValidated<T>(method, path, () => ({
			body: options.body !== undefined ? serializeBody(options.body) : undefined,
			query: options.query,
			...this.resolveTransportOptions(options, options.requestOptions),
			skipRetry: options.skipRetry,
		}));
	}

	/**
	 * The one validated path: check the path, then send. The spec is built
	 * only after validation, so serializing a write body cannot mask a path error.
	 * Building the spec runs caller code (body serialization), so its failures
	 * reject like every other request failure instead of throwing synchronously.
	 */
	private sendValidated<T>(method: string, path: string, spec: () => Omit<HttpRequestSpec, "method" | "path">): Promise<T> {
		const error = this.rejectOnInvalid(path, method);
		if (error !== undefined) return Promise.reject(error);

		let built: Omit<HttpRequestSpec, "method" | "path">;
		try {
			built = spec();
		} catch (specError) {
			if (specError instanceof ReelVaultValidationError) {
				return Promise.reject(
					new ReelVaultValidationError(specError.errors, {
						method: specError.method ?? method,
						url: specError.url ?? this.urlForValidation(path),
					}),
				);
			}

			return Promise.reject(specError);
		}

		return this.http.request<T>({ method, path, ...built });
	}

	/**
	 * Returns the raw `Response` without parsing the body, for streaming large
	 * files or reading response headers.
	 */
	protected _requestRaw(
		path: string,
		options?: Omit<HttpRequestSpec, "path"> & { requestOptions?: RequestOptions | undefined },
	): Promise<Response> {
		const error = this.rejectOnInvalid(path, options?.method ?? "GET");
		if (error !== undefined) return Promise.reject(error);

		const { requestOptions, ...spec } = options ?? {};

		return this.http.requestRaw({ ...spec, ...this.resolveTransportOptions(spec, requestOptions), path });
	}
}
