import type { PluginRuntimeStatus } from "@sdk/common/plugins";
import type { PluginUiManifestResponse } from "@sdk/plugin";
import { BaseResource } from "../core/base-resource";
import { serializeBody } from "../core/utils";

/** Options shared by the plugin route dispatch methods. */
export interface PluginDispatchOptions {
	method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | undefined;
	body?: unknown;
	query?: Record<string, string> | undefined;
}

export class PluginsClient extends BaseResource {
	list(): Promise<PluginRuntimeStatus[]> {
		return this._get<PluginRuntimeStatus[]>("/plugins");
	}

	getUiManifest(): Promise<PluginUiManifestResponse> {
		return this._get<PluginUiManifestResponse>("/plugins/ui/manifest");
	}

	call<TResponse = unknown>(
		pluginId: string,
		path: string,
		options?: { method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH"; body?: unknown; query?: Record<string, string> },
	): Promise<TResponse> {
		const method = options?.method ?? (options?.body ? "POST" : "GET");
		const cleanPath = safePluginCallPath(path);
		if (cleanPath instanceof Error) return Promise.reject(cleanPath);

		const url = `/plugins/${pluginId}/${cleanPath}`;

		if (method === "GET") return this._get<TResponse>(url, { query: options?.query });

		const request = { body: options?.body, query: options?.query };
		if (method === "DELETE") return this._delete<TResponse>(url, request);

		if (method === "PUT") return this._put<TResponse>(url, request);

		if (method === "PATCH") return this._patch<TResponse>(url, request);

		return this._post<TResponse>(url, request);
	}

	/** Dispatches the plugin's root route; the plugin owns the response schema and may return any JSON body. */
	dispatch<TResponse = unknown>(pluginId: string, options?: PluginDispatchOptions): Promise<TResponse> {
		const id = encodeURIComponent(pluginId);
		const method = options?.method ?? "GET";
		if (method === "GET") return this._get<TResponse>(`/plugins/${id}`, { query: options?.query });

		const request = { body: options?.body, query: options?.query };
		if (method === "DELETE") return this._delete<TResponse>(`/plugins/${id}`, request);

		if (method === "PUT") return this._put<TResponse>(`/plugins/${id}`, request);

		if (method === "PATCH") return this._patch<TResponse>(`/plugins/${id}`, request);

		return this._post<TResponse>(`/plugins/${id}`, request);
	}

	/**
	 * Dispatches a nested plugin route as a raw response. Plugin routes can serve
	 * binary assets as well as JSON, so parsing here would corrupt them.
	 */
	callRaw(pluginId: string, path: string, options?: PluginDispatchOptions): Promise<Response> {
		const cleanPath = safePluginCallPath(path);
		if (cleanPath instanceof Error) return Promise.reject(cleanPath);

		const url = `/plugins/${encodeURIComponent(pluginId)}/${cleanPath}`;

		return this._requestRaw(url, {
			method: options?.method,
			body: options?.body === undefined ? undefined : serializeBody(options.body),
			query: options?.query,
		});
	}

	/** Downloads a static asset of a plugin's UI bundle, keeping its content type, ETag and cache headers. */
	getUiAsset(pluginId: string, path: string): Promise<Response> {
		const cleanPath = safePluginCallPath(path);
		if (cleanPath instanceof Error) return Promise.reject(cleanPath);

		const url = `/plugins/ui/${encodeURIComponent(pluginId)}/${cleanPath}`;

		return this._requestRaw(url);
	}
}

const URL_SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Plugin API paths are addressed relative to `/v1/plugins/<pluginId>/`. Reject
 * anything that could escape that prefix (absolute URL, `//host`, `..`, a
 * query/fragment, backslashes) so a malicious schema cannot make an admin's
 * authenticated browser call arbitrary host endpoints.
 */
function safePluginCallPath(path: string): string | Error {
	const cleanPath = path.startsWith("/") ? path.slice(1) : path;
	if (
		cleanPath.length === 0 ||
		cleanPath.startsWith("/") ||
		cleanPath.includes("..") ||
		cleanPath.includes("\\") ||
		cleanPath.includes("?") ||
		cleanPath.includes("#") ||
		URL_SCHEME_PREFIX.test(cleanPath)
	) {
		return new Error("Plugin path must be relative to the plugin namespace");
	}

	return cleanPath;
}
