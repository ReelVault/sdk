import type { AdminAnalytics } from "@sdk/common/activity";
import type {
	AdminCacheStats,
	AdminFilesystemBrowse,
	AdminResourcesResponse,
	AdminStats,
	AdminUpdateCancelResponse,
	AdminUpdateHistoryPage,
	AdminUpdateInstallAllPreviewResponse,
	AdminUpdateInstallAllResponse,
	AdminUpdateInstallResponse,
	AdminUpdateStatus,
	AdminUpdateTarget,
	ImageCachePurgeResult,
	NotificationWebhook,
	UpdateNotificationWebhookBody,
} from "@sdk/common/admin";
import type { PreMajorChecklist } from "@sdk/common/admin-client-contracts";
import type { MaintenanceConfirmBody, MaintenancePreviewResponse, MaintenanceStatus } from "@sdk/common/admin-maintenance";
import type { AdminCreateAnnouncement, AdminUpdateAnnouncement, Announcement } from "@sdk/common/announcement";
import type { AdminFfmpegCapabilities } from "@sdk/common/ffmpeg-capabilities";
import type { MetadataProviderConfiguration } from "@sdk/common/metadata-providers";
import type { AdminProcessesResponse } from "@sdk/common/processes";
import type { RemoteAccessDiagnostics } from "@sdk/common/remote-access";
import type {
	ImportSystemSettings,
	ResetSystemSettings,
	SystemSettingsExport,
	SystemSettingsGrouped,
	UpdateSystemSettings,
} from "@sdk/common/settings";
import { BaseResource } from "../../core/base-resource";

export class AdminSettingsClient extends BaseResource {
	getRemoteAccessDiagnostics(): Promise<RemoteAccessDiagnostics> {
		return this._get("/admin/system/remote-access");
	}

	getSystemSettings(): Promise<SystemSettingsGrouped> {
		return this._get("/admin/settings");
	}

	updateSystemSettings(body: UpdateSystemSettings): Promise<SystemSettingsGrouped> {
		return this._patch("/admin/settings", { body });
	}

	exportSystemSettings(): Promise<SystemSettingsExport> {
		return this._get("/admin/settings/export");
	}

	previewSettingsImport(body: ImportSystemSettings): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/settings/import", { body: { ...body, dryRun: true } });
	}

	importSystemSettings(body: ImportSystemSettings & MaintenanceConfirmBody): Promise<SystemSettingsGrouped> {
		return this._post("/admin/settings/import", { body });
	}

	previewSettingsReset(body?: ResetSystemSettings): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/settings/reset", { body: { ...body, dryRun: true } });
	}

	resetSystemSettings(body?: ResetSystemSettings & Partial<MaintenanceConfirmBody>): Promise<SystemSettingsGrouped> {
		return this._post("/admin/settings/reset", { body });
	}

	getMaintenanceStatus(operationId: string): Promise<MaintenanceStatus> {
		return this._get(`/admin/maintenance-operations/${this.segment(operationId)}`);
	}

	// ─── System Updates ───────────────────────────────────────────────────────
	getUpdateStatus(): Promise<AdminUpdateStatus> {
		return this._get("/admin/update");
	}

	checkForUpdates(): Promise<AdminUpdateStatus> {
		return this._post("/admin/update/check", { body: undefined });
	}

	previewUpdateInstall(target: AdminUpdateTarget, options: { force?: boolean | undefined } = {}): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/update/install", { body: { target, force: options.force, dryRun: true } });
	}

	/** A server install waits while streams play (`update.blocked_active_streams`); `force` restarts anyway, ending them. */
	installUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
	): Promise<AdminUpdateInstallResponse> {
		return this._post("/admin/update/install", {
			body: { target, force: options.force, confirmToken: options.confirmToken, dryRun: false },
		});
	}

	previewUpdateRollback(target: AdminUpdateTarget, options: { force?: boolean | undefined } = {}): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/update/rollback", { body: { target, force: options.force, dryRun: true } });
	}

	/** Same stream guard as `installUpdate` for a server rollback. */
	rollbackUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
	): Promise<AdminUpdateInstallResponse> {
		return this._post("/admin/update/rollback", {
			body: { target, force: options.force, confirmToken: options.confirmToken, dryRun: false },
		});
	}

	/** Stops an install that is still downloading, verifying or extracting; refused once files are being replaced. */
	cancelUpdate(target: AdminUpdateTarget): Promise<AdminUpdateCancelResponse> {
		return this._post("/admin/update/cancel", { body: { target } });
	}

	getUpdateHistory(query?: { page?: number | undefined; limit?: number | undefined }): Promise<AdminUpdateHistoryPage> {
		return this._get("/admin/update/history", { query });
	}

	/** Plans the server and the web UI as one install. The returned token confirms both components. */
	previewInstallAll(options: { force?: boolean | undefined } = {}): Promise<AdminUpdateInstallAllPreviewResponse> {
		return this._post("/admin/update/install", { body: { target: "all", force: options.force, dryRun: true } });
	}

	/** Installs both components under one confirmation. `force` restarts the server while streams play, as in `installUpdate`. */
	installAll(options: { force?: boolean | undefined; confirmToken?: string | undefined } = {}): Promise<AdminUpdateInstallAllResponse> {
		return this._post("/admin/update/install", {
			body: { target: "all", force: options.force, confirmToken: options.confirmToken, dryRun: false },
		});
	}

	// ─── Background Processes ─────────────────────────────────────────────────
	getProcesses(): Promise<AdminProcessesResponse> {
		return this._get("/admin/system/processes");
	}

	getMetadataProviderConfigurations(): Promise<MetadataProviderConfiguration[]> {
		return this._get("/admin/providers");
	}

	updateMetadataProviderConfiguration(
		providerId: string,
		body: { priority?: number; enabled?: boolean },
	): Promise<MetadataProviderConfiguration> {
		return this._patch(`/admin/providers/${this.segment(providerId)}`, { body });
	}

	/** Persists provider priority order (first = highest priority). */
	reorderMetadataProviderConfigurations(providerIds: string[]): Promise<MetadataProviderConfiguration[]> {
		return this._put("/admin/providers/order", { body: { providerIds } });
	}

	getStats(): Promise<AdminStats> {
		return this._get("/admin/system");
	}

	getCacheStats(): Promise<AdminCacheStats> {
		return this._get("/admin/system/caches");
	}

	/** Previews or deletes the optimized image copies; the originals stay. Dry run is the default. */
	purgeImageCache(options: { dryRun?: boolean } = {}): Promise<ImageCachePurgeResult> {
		return this._delete("/admin/system/caches/images", { query: options });
	}

	getAnalytics(days?: number): Promise<AdminAnalytics> {
		return this._get("/admin/analytics", { query: days ? { days } : undefined });
	}

	getResources(query?: { hours?: number | undefined }): Promise<AdminResourcesResponse> {
		return this._get("/admin/system/resources", { query });
	}

	getFfmpegCapabilities(): Promise<AdminFfmpegCapabilities> {
		return this._get("/admin/system/ffmpeg");
	}

	refreshFfmpegCapabilities(): Promise<AdminFfmpegCapabilities> {
		return this._post("/admin/system/ffmpeg/refresh", { body: undefined });
	}

	browseFilesystem(path?: string): Promise<AdminFilesystemBrowse> {
		return this._get("/admin/directories", { query: path ? { path } : undefined });
	}

	getNotificationWebhook(): Promise<NotificationWebhook> {
		return this._get("/admin/notification-webhook");
	}

	updateNotificationWebhook(body: UpdateNotificationWebhookBody): Promise<NotificationWebhook> {
		return this._patch("/admin/notification-webhook", { body });
	}

	// ─── Announcement ─────────────────────────────────────────────────────────
	getAnnouncement(): Promise<Announcement | null> {
		return this._get("/admin/announcement");
	}

	createAnnouncement(body: AdminCreateAnnouncement): Promise<Announcement> {
		return this._post("/admin/announcement", { body });
	}

	/** Patches only the supplied fields; `link: null` clears the banner's call to action. */
	updateAnnouncement(body: AdminUpdateAnnouncement): Promise<Announcement> {
		return this._put("/admin/announcement", { body });
	}

	deleteAnnouncement(): Promise<void> {
		return this._delete<void>("/admin/announcement");
	}

	getPreMajorChecklist(): Promise<PreMajorChecklist> {
		return this._get("/admin/system/upgrade-readiness");
	}
}
