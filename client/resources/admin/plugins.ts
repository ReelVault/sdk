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
	getConfig(pluginId: string, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/config`, {
			requestOptions,
		});
	}

	updateConfig(pluginId: string, body: Record<string, unknown>, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/config`, {
			body,
			requestOptions,
		});
	}

	bulkUpdate(body: PluginBulkStateBody, requestOptions?: RequestOptions): Promise<PluginBulkStateResult> {
		return this._post("/admin/plugins/bulk-update", {
			body,
			requestOptions,
		});
	}

	updatePinned(pluginId: string, pinned: boolean, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { pinned },
			requestOptions,
		});
	}

	updateCsp(pluginId: string, enabled: boolean, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { cspEnabled: enabled },
			requestOptions,
		});
	}

	resetConfig(pluginId: string, body: ResetPluginConfigBody = {}, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/config`, {
			body,
			requestOptions,
		});
	}

	exportConfig(pluginId: string, requestOptions?: RequestOptions): Promise<PluginConfigExport> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/config/export`, {
			requestOptions,
		});
	}

	importConfig(pluginId: string, body: PluginConfigExport, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this._post(`/admin/plugins/${this.segment(pluginId)}/config/import`, {
			body,
			requestOptions,
		});
	}

	/** Declared vs runtime contributions and live quota use for one plugin. */
	getContributions(pluginId: string, requestOptions?: RequestOptions): Promise<PluginContributionsView> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/contributions`, {
			requestOptions,
		});
	}

	list(requestOptions?: RequestOptions): Promise<PluginAdminStatus[]> {
		return this._get("/admin/plugins", {
			requestOptions,
		});
	}

	bulkReload(requestOptions?: RequestOptions): Promise<PluginAdminStatus[]> {
		return this._post("/admin/plugins/bulk-reload", {
			body: undefined,
			requestOptions,
		});
	}

	enable(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { enabled: true },
			requestOptions,
		});
	}

	disable(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, {
			body: { enabled: false },
			requestOptions,
		});
	}

	/** The manifest declarations, stored consent and the server's approve/revoke decisions. */
	getGrant(pluginId: string, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/grant`, {
			requestOptions,
		});
	}

	/** Omitting `capabilities` grants every declared capability. */
	approveGrant(pluginId: string, body: ApprovePluginGrantBody = {}, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/grant`, {
			body,
			requestOptions,
		});
	}

	revokeGrant(pluginId: string, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/grant`, {
			requestOptions,
		});
	}

	/**
	 * In-memory failure-isolation counters since boot (never persisted). A
	 * `pluginId` narrows the snapshot to one plugin.
	 */
	getOperationStats(pluginId?: string, requestOptions?: RequestOptions): Promise<PluginOperationStatsView> {
		return this._get("/admin/plugins/call-stats", {
			query: pluginId ? { pluginId } : undefined,
			requestOptions,
		});
	}

	/** Clears one operation's circuit, or every circuit of the plugin when `operation` is omitted. */
	resetOperationCircuits(
		pluginId: string,
		body: ResetPluginOperationBody = {},
		requestOptions?: RequestOptions,
	): Promise<PluginOperationStatsView> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/call-stats`, {
			body,
			requestOptions,
		});
	}

	getUiSettings(pluginId: string, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/ui`, {
			requestOptions,
		});
	}

	updateUiSettings(pluginId: string, body: UpdatePluginUiSettingsBody, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/ui`, {
			body,
			requestOptions,
		});
	}

	/** Clears every switch so the plugin's whole UI is visible again. */
	resetUiSettings(pluginId: string, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/ui`, {
			requestOptions,
		});
	}

	reload(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this._post(`/admin/plugins/${this.segment(pluginId)}/reload`, {
			body: undefined,
			requestOptions,
		});
	}

	// ─── Plugin catalog ───────────────────────────────────────────────────────
	listRepositories(requestOptions?: RequestOptions): Promise<PluginRepository[]> {
		return this._get("/admin/plugin-repositories", {
			requestOptions,
		});
	}

	createRepository(body: { name: string; url: string; token?: string }, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this._post("/admin/plugin-repositories", {
			body,
			requestOptions,
		});
	}

	updateRepository(repositoryId: string, body: UpdatePluginRepositoryBody, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this._patch(`/admin/plugin-repositories/${this.segment(repositoryId)}`, {
			body,
			requestOptions,
		});
	}

	deleteRepository(repositoryId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/plugin-repositories/${this.segment(repositoryId)}`, {
			requestOptions,
		});
	}

	refreshRepository(repositoryId: string, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this._post(`/admin/plugin-repositories/${this.segment(repositoryId)}/refresh`, {
			body: undefined,
			requestOptions,
		});
	}

	getCatalog(requestOptions?: RequestOptions): Promise<PluginCatalogResult> {
		return this._get("/admin/plugin-catalog", {
			requestOptions,
		});
	}

	installFromCatalog(body: InstallCatalogPluginBody, requestOptions?: RequestOptions): Promise<InstallCatalogPluginResponse> {
		return this._post("/admin/plugins", {
			body,
			requestOptions,
		});
	}

	/** Dry run of an archive install: reports what would change, installs nothing. */
	validatePluginArchive(file: File, requestOptions?: RequestOptions): Promise<PluginValidationResult> {
		const form = new FormData();
		form.append("file", file);

		return this._post("/admin/plugins/uploads/validate", {
			body: form,
			requestOptions,
		});
	}

	uninstall(
		pluginId: string,
		options: { dryRun?: boolean; confirm?: string } = {},
		requestOptions?: RequestOptions,
	): Promise<UninstallPluginResult> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}`, {
			body: options,
			requestOptions,
		});
	}

	// ─── Plugins ──────────────────────────────────────────────────────────────
	/** Uploads a plugin archive using fetch; use `installPluginArchive` for upload-progress events. */
	installUpload(file: Blob, requestOptions?: RequestOptions): Promise<InstallCatalogPluginResponse> {
		const body = new FormData();
		body.set("file", file, "plugin.upload");

		return this._post("/admin/plugins/uploads", {
			body,
			requestOptions,
		});
	}

	get(pluginId: string, query?: PluginByIdQuery, requestOptions?: RequestOptions): Promise<PluginByIdResponse> {
		return this._get<PluginByIdResponse>(`/admin/plugins/${this.segment(pluginId)}`, {
			query,
			requestOptions,
		});
	}
}
