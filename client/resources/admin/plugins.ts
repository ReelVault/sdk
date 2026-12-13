import type { SelectFields } from "@sdk/common/contract/fields";
import type { UninstallPluginResult } from "@sdk/common/operation-results";
import type {
	InstallCatalogPluginBody,
	InstallCatalogPluginResponse,
	PluginCatalogResult,
	PluginRepository,
	PluginValidationResult,
	UpdatePluginRepositoryBody,
} from "@sdk/common/plugin-catalog";
import type { ApprovePluginGrantBody, PluginGrantView } from "@sdk/common/plugin-grants";
import type { PluginOperationStatsView, ResetPluginOperationBody } from "@sdk/common/plugin-operations";
import type {
	PluginAdminStatus,
	PluginBulkStateBody,
	PluginBulkStateResult,
	PluginByIdQuery,
	PluginByIdResponse,
	PluginConfigDetails,
	PluginConfigExport,
	PluginContributionsView,
	PluginUiSettings,
	ResetPluginConfigBody,
	UpdatePluginUiSettingsBody,
} from "@sdk/common/plugins";
import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

export class AdminPluginsClient extends BaseResource {
	getPluginConfig(pluginId: string, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/config`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updatePluginConfig(pluginId: string, body: Record<string, unknown>, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/config`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	setPluginsEnabled(body: PluginBulkStateBody, requestOptions?: RequestOptions): Promise<PluginBulkStateResult> {
		return this._post("/admin/plugins/bulk-update", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	setPluginPinned(pluginId: string, pinned: boolean, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { pinned },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	setPluginCsp(pluginId: string, enabled: boolean, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { cspEnabled: enabled },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	resetPluginConfig(pluginId: string, body: ResetPluginConfigBody = {}, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/config`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	exportPluginConfig(pluginId: string, requestOptions?: RequestOptions): Promise<PluginConfigExport> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/config/export`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	importPluginConfig(pluginId: string, body: PluginConfigExport, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._post(`/admin/plugins/${this.segment(pluginId)}/config/import`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Declared vs runtime contributions and live quota use for one plugin. */
	getPluginContributions(pluginId: string, requestOptions?: RequestOptions): Promise<PluginContributionsView> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/contributions`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPlugins(requestOptions?: RequestOptions): Promise<PluginAdminStatus[]> {
		return this._get("/admin/plugins", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	reloadPlugins(requestOptions?: RequestOptions): Promise<PluginAdminStatus[]> {
		return this._post("/admin/plugins/bulk-reload", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	enablePlugin(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { enabled: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	disablePlugin(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { enabled: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The manifest declarations, stored consent and the server's approve/revoke decisions. */
	getPluginGrant(pluginId: string, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/grant`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Omitting `capabilities` grants every declared capability. */
	approvePluginGrant(pluginId: string, body: ApprovePluginGrantBody = {}, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/grant`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	revokePluginGrant(pluginId: string, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/grant`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * In-memory failure-isolation counters since boot (never persisted). A
	 * `pluginId` narrows the snapshot to one plugin.
	 */
	getPluginOperationStats(pluginId?: string, requestOptions?: RequestOptions): Promise<PluginOperationStatsView> {
		return this._get("/admin/plugins/call-stats", {
			query: pluginId ? { pluginId } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Clears one operation's circuit, or every circuit of the plugin when `operation` is omitted. */
	resetPluginOperationCircuits(
		pluginId: string,
		body: ResetPluginOperationBody = {},
		requestOptions?: RequestOptions,
	): Promise<PluginOperationStatsView> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/call-stats`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPluginUiSettings(pluginId: string, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/ui`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updatePluginUiSettings(pluginId: string, body: UpdatePluginUiSettingsBody, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/ui`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Clears every switch so the plugin's whole UI is visible again. */
	resetPluginUiSettings(pluginId: string, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/ui`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	reloadPlugin(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._post(`/admin/plugins/${this.segment(pluginId)}/reload`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Plugin catalog ───────────────────────────────────────────────────────
	getPluginRepositories(requestOptions?: RequestOptions): Promise<PluginRepository[]> {
		return this._get("/admin/plugin-repositories", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	createPluginRepository(body: { name: string; url: string; token?: string }, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this._post("/admin/plugin-repositories", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updatePluginRepository(
		repositoryId: string,
		body: UpdatePluginRepositoryBody,
		requestOptions?: RequestOptions,
	): Promise<PluginRepository> {
		return this._patch(`/admin/plugin-repositories/${this.segment(repositoryId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deletePluginRepository(repositoryId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/plugin-repositories/${this.segment(repositoryId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshPluginRepository(repositoryId: string, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this._post(`/admin/plugin-repositories/${this.segment(repositoryId)}/refresh`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPluginCatalog(requestOptions?: RequestOptions): Promise<PluginCatalogResult> {
		return this._get("/admin/plugin-catalog", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	installCatalogPlugin(body: InstallCatalogPluginBody, requestOptions?: RequestOptions): Promise<InstallCatalogPluginResponse> {
		return this._post("/admin/plugins", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Dry run of an archive install: reports what would change, installs nothing. */
	validatePluginArchive(file: File, requestOptions?: RequestOptions): Promise<PluginValidationResult> {
		const form = new FormData();
		form.append("file", file);

		return this._post("/admin/plugins/uploads/validate", {
			body: form,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	uninstallPlugin(
		pluginId: string,
		options: { dryRun?: boolean; confirm?: string } = {},
		requestOptions?: RequestOptions,
	): Promise<UninstallPluginResult> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}`, {
			body: options,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Plugins ──────────────────────────────────────────────────────────────
	/** Uploads a plugin archive using fetch; use `installPluginArchive` for upload-progress events. */
	installPluginUpload(file: Blob, requestOptions?: RequestOptions): Promise<InstallCatalogPluginResponse> {
		const body = new FormData();
		body.set("file", file, "plugin.upload");

		return this._post("/admin/plugins/uploads", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPlugin<F extends string>(
		pluginId: string,
		query?: PluginByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<PluginByIdResponse, F>> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
