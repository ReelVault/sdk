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

export class AdminPluginsClient extends BaseResource {
	getPluginConfig(pluginId: string): Promise<PluginConfigDetails> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/config`);
	}

	updatePluginConfig(pluginId: string, body: Record<string, unknown>): Promise<PluginConfigDetails> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/config`, { body });
	}

	setPluginsEnabled(body: PluginBulkStateBody): Promise<PluginBulkStateResult> {
		return this._post("/admin/plugins/bulk-update", { body });
	}

	setPluginPinned(pluginId: string, pinned: boolean): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, { body: { pinned } });
	}

	setPluginCsp(pluginId: string, enabled: boolean): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, { body: { cspEnabled: enabled } });
	}

	resetPluginConfig(pluginId: string, body: ResetPluginConfigBody = {}): Promise<PluginConfigDetails> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/config`, { body });
	}

	exportPluginConfig(pluginId: string): Promise<PluginConfigExport> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/config/export`);
	}

	importPluginConfig(pluginId: string, body: PluginConfigExport): Promise<PluginConfigDetails> {
		return this._post(`/admin/plugins/${this.segment(pluginId)}/config/import`, { body });
	}

	/** Declared vs runtime contributions and live quota use for one plugin. */
	getPluginContributions(pluginId: string): Promise<PluginContributionsView> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/contributions`);
	}

	getPlugins(): Promise<PluginAdminStatus[]> {
		return this._get("/admin/plugins");
	}

	reloadPlugins(): Promise<PluginAdminStatus[]> {
		return this._post("/admin/plugins/bulk-reload", { body: undefined });
	}

	enablePlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, { body: { enabled: true } });
	}

	disablePlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${this.segment(pluginId)}`, { body: { enabled: false } });
	}

	/** The manifest declarations, stored consent and the server's approve/revoke decisions. */
	getPluginGrant(pluginId: string): Promise<PluginGrantView> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/grant`);
	}

	/** Omitting `capabilities` grants every declared capability. */
	approvePluginGrant(pluginId: string, body: ApprovePluginGrantBody = {}): Promise<PluginGrantView> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/grant`, { body });
	}

	revokePluginGrant(pluginId: string): Promise<PluginGrantView> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/grant`);
	}

	/**
	 * In-memory failure-isolation counters since boot (never persisted). A
	 * `pluginId` narrows the snapshot to one plugin.
	 */
	getPluginOperationStats(pluginId?: string): Promise<PluginOperationStatsView> {
		return this._get("/admin/plugins/call-stats", { query: pluginId ? { pluginId } : undefined });
	}

	/** Clears one operation's circuit, or every circuit of the plugin when `operation` is omitted. */
	resetPluginOperationCircuits(pluginId: string, body: ResetPluginOperationBody = {}): Promise<PluginOperationStatsView> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/call-stats`, { body });
	}

	getPluginUiSettings(pluginId: string): Promise<PluginUiSettings> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}/ui`);
	}

	updatePluginUiSettings(pluginId: string, body: UpdatePluginUiSettingsBody): Promise<PluginUiSettings> {
		return this._put(`/admin/plugins/${this.segment(pluginId)}/ui`, { body });
	}

	/** Clears every switch so the plugin's whole UI is visible again. */
	resetPluginUiSettings(pluginId: string): Promise<PluginUiSettings> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}/ui`);
	}

	reloadPlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this._post(`/admin/plugins/${this.segment(pluginId)}/reload`, { body: undefined });
	}

	// ─── Plugin catalog ───────────────────────────────────────────────────────
	getPluginRepositories(): Promise<PluginRepository[]> {
		return this._get("/admin/plugin-repositories");
	}

	createPluginRepository(body: { name: string; url: string; token?: string }): Promise<PluginRepository> {
		return this._post("/admin/plugin-repositories", { body });
	}

	updatePluginRepository(repositoryId: string, body: UpdatePluginRepositoryBody): Promise<PluginRepository> {
		return this._patch(`/admin/plugin-repositories/${this.segment(repositoryId)}`, { body });
	}

	deletePluginRepository(repositoryId: string): Promise<void> {
		return this._delete<void>(`/admin/plugin-repositories/${this.segment(repositoryId)}`);
	}

	refreshPluginRepository(repositoryId: string): Promise<PluginRepository> {
		return this._post(`/admin/plugin-repositories/${this.segment(repositoryId)}/refresh`, { body: undefined });
	}

	getPluginCatalog(): Promise<PluginCatalogResult> {
		return this._get("/admin/plugin-catalog");
	}

	installCatalogPlugin(body: InstallCatalogPluginBody): Promise<InstallCatalogPluginResponse> {
		return this._post("/admin/plugins", { body });
	}

	/** Dry run of an archive install: reports what would change, installs nothing. */
	validatePluginArchive(file: File): Promise<PluginValidationResult> {
		const form = new FormData();
		form.append("file", file);

		return this._post("/admin/plugins/uploads/validate", { body: form });
	}

	uninstallPlugin(pluginId: string, options: { dryRun?: boolean; confirm?: string } = {}): Promise<UninstallPluginResult> {
		return this._delete(`/admin/plugins/${this.segment(pluginId)}`, { body: options });
	}

	// ─── Plugins ──────────────────────────────────────────────────────────────
	/** Uploads a plugin archive using fetch; use `installPluginArchive` for upload-progress events. */
	installPluginUpload(file: Blob): Promise<InstallCatalogPluginResponse> {
		const body = new FormData();
		body.set("file", file, "plugin.upload");

		return this._post("/admin/plugins/uploads", { body });
	}

	getPlugin<F extends string>(pluginId: string, query?: PluginByIdQuery<F>): Promise<SelectFields<PluginByIdResponse, F>> {
		return this._get(`/admin/plugins/${this.segment(pluginId)}`, { query });
	}
}
