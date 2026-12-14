import { BaseResource } from "../core/base-resource";
import { HttpClient } from "../core/http-client";
import type { ResourceConfig } from "../core/types";
import { AdminApiKeysClient } from "./admin/api-keys";
import { AdminDatabaseClient } from "./admin/database";
import { AdminLogsClient } from "./admin/logs";
import { AdminPluginUploadClient } from "./admin/plugin-upload";
import { AdminPluginsClient } from "./admin/plugins";
import { AdminSettingsClient } from "./admin/settings";
import { AdminSidecarsClient } from "./admin/sidecars";
import { AdminUsersClient } from "./admin/users";
import { AdminWorkersClient } from "./admin/workers";

/**
 * Administration, grouped by the sub-resource each group owns: settings,
 * workers (and their jobs/operations), users, plugins, logs, database,
 * API keys and sidecars. Call the group that owns the route, e.g.
 * `client.admin.users.list()` or `client.admin.workers.listJobs()`.
 */
export class AdminClient extends BaseResource {
	public readonly settings: AdminSettingsClient;
	public readonly workers: AdminWorkersClient;
	public readonly users: AdminUsersClient;
	public readonly plugins: AdminPluginsClient;
	public readonly logs: AdminLogsClient;
	public readonly database: AdminDatabaseClient;
	public readonly apiKeys: AdminApiKeysClient;
	public readonly sidecars: AdminSidecarsClient;
	public readonly pluginUpload: AdminPluginUploadClient;

	constructor(config: ResourceConfig, http?: HttpClient) {
		super(config, http);
		const httpClient = http ?? new HttpClient(config);
		this.settings = new AdminSettingsClient(config, httpClient);
		this.workers = new AdminWorkersClient(config, httpClient);
		this.users = new AdminUsersClient(config, httpClient);
		this.plugins = new AdminPluginsClient(config, httpClient);
		this.logs = new AdminLogsClient(config, httpClient);
		this.database = new AdminDatabaseClient(config, httpClient);
		this.apiKeys = new AdminApiKeysClient(config, httpClient);
		this.sidecars = new AdminSidecarsClient(config, httpClient);
		this.pluginUpload = new AdminPluginUploadClient(config, httpClient);
	}
}
