import type { PluginRuntimeStatus } from "@sdk/common/plugins";
import type { PluginUiManifestResponse } from "@sdk/plugin";
import { BaseResource } from "../core/base-resource";
import { serializeBody } from "../core/body";
import { ReelVaultValidationError } from "../core/errors";
import type { RequestOptions } from "../core/types";
import { encodePathSegment } from "../core/url";
import { assertValidPath } from "../core/validation";

/**
 * The versioned path of a static asset of a plugin's UI bundle, for frontends
 * that build the URL themselves (an `<img>`/`<script>` src, a custom player)
 * without a client instance: prepend the server base address to use it. The
 * `pluginId` is encoded as one path segment and the asset path passes the
 * same namespace guard as `PluginsClient.getUiAsset` — a path that could
 * escape `/v1/plugins/ui/<pluginId>/` refuses with `ReelVaultValidationError`
 * thrown synchronously, like every other synchronous URL builder. Loading
 * the URL requires the session cookie (see `PluginsClient.getUiAssetUrl`).
 */
export function pluginUiAssetUrl(pluginId: string, path: string): string {
	return `/v1${pluginUiAssetPath(pluginId, path, "GET")}`;
}

/**
 * The one plugin UI asset resource path (no `/v1` prefix): the encoded
 * `pluginId` segment plus the guarded asset path. `method`/`url` name the
 * attempted dispatch in a refusal, exactly as `getUiAsset` reports it.
 */
function pluginUiAssetPath(pluginId: string, path: string, method: string, url?: string): string {
	const cleanPath = safePluginCallPath(path, method, url);
	if (cleanPath instanceof Error) throw cleanPath;

	const resourcePath = `/plugins/ui/${encodePathSegment(pluginId)}/${cleanPath}`;
	assertValidPath(resourcePath, { method, url });

	return resourcePath;
}

/** Options shared by the plugin route dispatch methods, plus per-request transport options. */
export interface PluginDispatchOptions extends RequestOptions {
	method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | undefined;
	body?: unknown;
	query?: Record<string, string> | undefined;
}

export class PluginsClient extends BaseResource {
	list(requestOptions?: RequestOptions): Promise<PluginRuntimeStatus[]> {
		return this._get<PluginRuntimeStatus[]>("/plugins", {
			requestOptions,
		});
	}

	getUiManifest(requestOptions?: RequestOptions): Promise<PluginUiManifestResponse> {
		return this._get<PluginUiManifestResponse>("/plugins/ui/manifest", {
			requestOptions,
		});
	}

	call<TResponse = unknown>(pluginId: string, path: string, options?: PluginDispatchOptions): Promise<TResponse> {
		const method = this.dispatchMethod(options);
		const cleanPath = safePluginCallPath(
			path,
			method,
			this.urlForValidation(`/ext/${this.segment(pluginId)}/${withoutLeadingSlash(path)}`),
		);
		if (cleanPath instanceof Error) return Promise.reject(cleanPath);

		return this.#dispatchParsed(`/ext/${this.segment(pluginId)}/${cleanPath}`, method, options);
	}

	/**
	 * Dispatches the plugin's root route; the plugin owns the response schema and may return any
	 * JSON body. Without an explicit method, a body infers `POST` and no body `GET`, like `call`.
	 */
	dispatch<TResponse = unknown>(pluginId: string, options?: PluginDispatchOptions): Promise<TResponse> {
		return this.#dispatchParsed(`/ext/${this.segment(pluginId)}`, this.dispatchMethod(options), options);
	}

	/** The one method inference for `call`, `dispatch` and `callRaw`: an explicit method wins, else a present body (even a falsy one) means `POST`. */
	private dispatchMethod(options?: PluginDispatchOptions): NonNullable<PluginDispatchOptions["method"]> {
		return options?.method ?? (options?.body !== undefined ? "POST" : "GET");
	}

	/**
	 * The one parsed dispatch for `call` and `dispatch`: the write helpers
	 * serialize the body in `send`, so the raw body travels as given. `callRaw`
	 * stays separate because `_requestRaw` needs a pre-serialized `BodyInit`.
	 */
	#dispatchParsed<TResponse>(
		url: string,
		method: NonNullable<PluginDispatchOptions["method"]>,
		options?: PluginDispatchOptions,
	): Promise<TResponse> {
		const request = {
			body: options?.body,
			query: options?.query,
			requestOptions: options,
		};

		if (method === "GET") return this._get<TResponse>(url, request);

		if (method === "DELETE") return this._delete<TResponse>(url, request);

		if (method === "PUT") return this._put<TResponse>(url, request);

		if (method === "PATCH") return this._patch<TResponse>(url, request);

		return this._post<TResponse>(url, request);
	}

	/**
	 * Dispatches a nested plugin route as a raw response. Plugin routes can serve
	 * binary assets as well as JSON, so parsing here would corrupt them. Without
	 * an explicit method, a body infers `POST` and no body `GET`, like `call`.
	 */
	callRaw(pluginId: string, path: string, options?: PluginDispatchOptions): Promise<Response> {
		const method = this.dispatchMethod(options);
		const cleanPath = safePluginCallPath(
			path,
			method,
			this.urlForValidation(`/ext/${this.segment(pluginId)}/${withoutLeadingSlash(path)}`),
		);
		if (cleanPath instanceof Error) return Promise.reject(cleanPath);

		const url = `/ext/${this.segment(pluginId)}/${cleanPath}`;

		// Serializing runs caller code (cyclic or BigInt bodies refuse with a
		// validation error); like every other request failure it must reject,
		// never throw synchronously.
		let body: BodyInit | undefined;
		try {
			body = options?.body === undefined ? undefined : serializeBody(options.body);
		} catch (error) {
			if (error instanceof ReelVaultValidationError) {
				return Promise.reject(
					new ReelVaultValidationError(error.errors, {
						method: error.method ?? method,
						url: error.url ?? this.urlForValidation(url),
					}),
				);
			}

			return Promise.reject(error);
		}

		return this._requestRaw(url, {
			method,
			body,
			query: options?.query,
			requestOptions: options,
		});
	}

	/** Downloads a static asset of a plugin's UI bundle, keeping its content type, ETag and cache headers. */
	getUiAsset(pluginId: string, path: string, requestOptions?: RequestOptions): Promise<Response> {
		const cleanPath = safePluginCallPath(
			path,
			"GET",
			this.urlForValidation(`/plugins/ui/${this.segment(pluginId)}/${withoutLeadingSlash(path)}`),
		);
		if (cleanPath instanceof Error) return Promise.reject(cleanPath);

		const url = `/plugins/ui/${this.segment(pluginId)}/${cleanPath}`;

		return this._requestRaw(url, {
			requestOptions,
		});
	}

	/**
	 * Absolute URL of a static asset of a plugin's UI bundle, for links the
	 * caller opens itself (a module script, an image). It carries no
	 * credentials — loading it requires the session cookie, like
	 * `ImagesClient.getUrl`. The path passes the same `getUiAsset` guard, and
	 * a refusal throws `ReelVaultValidationError` synchronously naming the
	 * attempted URL, like every other synchronous URL builder. Without a
	 * client instance, {@link pluginUiAssetUrl} builds the versioned path.
	 */
	getUiAssetUrl(pluginId: string, path: string): string {
		const attempt = `/plugins/ui/${this.segment(pluginId)}/${withoutLeadingSlash(path)}`;
		return this.apiUrl(pluginUiAssetPath(pluginId, path, "GET", this.urlForValidation(attempt))).toString();
	}
}

const URL_SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;
// Every C0/C1 control character. The URL parser strips tab/LF/CR from the
// whole address before dot-segment normalization, so a literal control
// between two dots (`.\t.`) re-forms `..` only after this guard has passed.
function hasControlCharacters(value: string): boolean {
	for (let index = 0; index < value.length; index++) {
		const code = value.charCodeAt(index);
		if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return true;
	}

	return false;
}

/**
 * The path with one leading `/` removed — the form dispatch sends after the
 * namespace prefix. The refusal URL is built from this same form, so the
 * address it names is the address dispatch would have built.
 */
function withoutLeadingSlash(path: string): string {
	return path.startsWith("/") ? path.slice(1) : path;
}

/**
 * Plugin API paths are addressed relative to `/v1/ext/<pluginId>/`. Reject
 * anything that could escape that prefix (absolute URL, `//host`, `..`, a
 * query/fragment, backslashes) so a malicious schema cannot make an admin's
 * authenticated browser call arbitrary host endpoints. Each segment is also
 * decoded once and rejected when it collapses to `.`/`..` or smuggles a `/`
 * or `\` (`%2e%2e`, `%2f`, `%5c` and kin): the server's routing collapses
 * percent-encoded dot segments before matching, so they would escape the
 * namespace exactly like a literal `..`. Dots inside a segment
 * (`a..b`, `app.min.js`) are not dot segments and pass. Controls are refused raw
 * or decoded alike: the URL parser strips tab/LF/CR from the whole address
 * before resolving dot segments, so `.\t.` re-forms `..` only in the parser
 * — after this guard — and no other C0/C1 control belongs in a path either.
 * A segment carrying an unpaired surrogate cannot be encoded at all, so it
 * is refused as a validation error too — like an unencodable `pluginId` in the same URL —
 * instead of reaching the wire as the replacement character; every refusal
 * of this guard is that one validation error, naming the dispatch method and
 * the attempted target URL (when the configured base can form one).
 */
function safePluginCallPath(path: string, method: string, url: string | undefined): string | Error {
	const refuse = (): ReelVaultValidationError =>
		new ReelVaultValidationError([{ path: "path", message: "Plugin path must be relative to the plugin namespace", value: path }], {
			method,
			url,
		});

	const cleanPath = withoutLeadingSlash(path);
	if (
		cleanPath.length === 0 ||
		cleanPath.startsWith("/") ||
		cleanPath.includes("\\") ||
		cleanPath.includes("?") ||
		cleanPath.includes("#") ||
		hasControlCharacters(cleanPath) ||
		URL_SCHEME_PREFIX.test(cleanPath)
	) {
		return refuse();
	}

	for (const segment of cleanPath.split("/")) {
		let decoded: string;
		try {
			decoded = decodeURIComponent(segment);
			// Decoding alone does not refuse a raw unpaired surrogate, which
			// `decodeURIComponent` passes through; encoding the segment does
			// refuse it (`encodeURIComponent` throws), like every id segment.
			encodeURIComponent(segment);
		} catch {
			return refuse();
		}
		if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\") || hasControlCharacters(decoded)) {
			return refuse();
		}
	}

	return cleanPath;
}
