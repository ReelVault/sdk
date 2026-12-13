import type { InstallCatalogPluginResponse } from "@sdk/common/plugin-catalog";
import { BaseResource } from "../../core/base-resource";
import { NetworkError, ReelVaultError, TimeoutError } from "../../core/errors";
import { buildUrl } from "../../core/utils";

export class AdminPluginUploadClient extends BaseResource {
	/**
	 * Installs (or upgrades) a plugin from a locally uploaded `.zip` / `.tar` /
	 * `.tar.gz` archive. Uses XMLHttpRequest rather than fetch because fetch
	 * exposes no upload-progress events; `onProgress` reports byte counts while
	 * the request body is being sent. Failures use the same structured errors
	 * as every other client request.
	 */
	installPluginArchive(
		file: File,
		onProgress?: (uploadedBytes: number, totalBytes: number) => void,
	): Promise<InstallCatalogPluginResponse> {
		const timeoutMs = 120_000;
		const url = buildUrl(this.config.baseUrl, "/admin/plugins/uploads").toString();

		return new Promise((resolve, reject) => {
			const request = new XMLHttpRequest();
			request.open("POST", url);
			// Session auth is cookie-based (browsers carry no bearer token) — the
			// cookie must be attached even when the API lives on another origin.
			if (this.config.credentials === "include") request.withCredentials = true;

			if (this.config.accessToken) request.setRequestHeader("Authorization", `Bearer ${this.config.accessToken}`);

			request.timeout = timeoutMs;

			request.upload.addEventListener("progress", (event) => {
				if (event.lengthComputable) onProgress?.(event.loaded, event.total);
			});
			request.addEventListener("load", () => {
				const body = parseJsonBody(request.responseText);
				const requestId = request.getResponseHeader("x-request-id") ?? request.getResponseHeader("request-id") ?? undefined;
				// A plain-text error body carries the server's message; keep it in the error.
				const statusText = typeof body === "string" && body.trim() ? body.trim() : request.statusText;
				if (request.status >= 200 && request.status < 300) {
					if (isInstallResponse(body)) {
						resolve(body);

						return;
					}

					reject(new ReelVaultError(request.status, "Invalid plugin install response", body, url, requestId, { method: "POST" }));

					return;
				}

				reject(new ReelVaultError(request.status, statusText, body, url, requestId, { method: "POST" }));
			});
			request.addEventListener("error", () =>
				reject(new NetworkError("Plugin install upload failed — check the server connection.", url, undefined, "POST")),
			);
			request.addEventListener("timeout", () => reject(new TimeoutError(url, timeoutMs)));
			request.addEventListener("abort", () => reject(new NetworkError("Plugin install upload aborted.", url, undefined, "POST")));

			const form = new FormData();
			form.append("file", file);
			request.send(form);
		});
	}
}

function parseJsonBody(text: string | undefined): unknown {
	if (!text) return undefined;

	try {
		return JSON.parse(text) as unknown;
	} catch {
		// Keep plain-text error bodies so their message reaches ReelVaultError.
		return text;
	}
}

function isInstallResponse(value: unknown): value is InstallCatalogPluginResponse {
	return typeof value === "object" && value !== null && "pluginId" in value && "version" in value && "upgraded" in value;
}
