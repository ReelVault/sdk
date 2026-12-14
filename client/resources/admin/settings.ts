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
import type { AdminUpdateAnnouncement, Announcement } from "@sdk/common/announcement";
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
import type { RequestOptions } from "../../core/types";

export class AdminSettingsClient extends BaseResource {
	getRemoteAccessDiagnostics(requestOptions?: RequestOptions): Promise<RemoteAccessDiagnostics> {
		return this._get("/admin/system/remote-access", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getSystemSettings(requestOptions?: RequestOptions): Promise<SystemSettingsGrouped> {
		return this._get("/admin/settings", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateSystemSettings(body: UpdateSystemSettings, requestOptions?: RequestOptions): Promise<SystemSettingsGrouped> {
		return this._patch("/admin/settings", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	exportSystemSettings(requestOptions?: RequestOptions): Promise<SystemSettingsExport> {
		return this._get("/admin/settings/export", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewSettingsImport(body: ImportSystemSettings, requestOptions?: RequestOptions): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/settings/import", {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	importSystemSettings(
		body: ImportSystemSettings & Omit<MaintenanceConfirmBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SystemSettingsGrouped> {
		return this._post("/admin/settings/import", {
			body: { ...body, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewSettingsReset(body?: ResetSystemSettings, requestOptions?: RequestOptions): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/settings/reset", {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	resetSystemSettings(
		body?: ResetSystemSettings & Omit<Partial<MaintenanceConfirmBody>, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SystemSettingsGrouped> {
		return this._post("/admin/settings/reset", {
			body: { ...body, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getMaintenanceStatus(operationId: string, requestOptions?: RequestOptions): Promise<MaintenanceStatus> {
		return this._get(`/admin/maintenance-operations/${this.segment(operationId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── System Updates ───────────────────────────────────────────────────────
	getUpdateStatus(requestOptions?: RequestOptions): Promise<AdminUpdateStatus> {
		return this._get("/admin/update", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	checkForUpdates(requestOptions?: RequestOptions): Promise<AdminUpdateStatus> {
		return this._post("/admin/update/check", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewUpdateInstall(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/update/install", {
			body: { target, force: options.force, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** A server install waits while streams play (`update.blocked_active_streams`); `force` restarts anyway, ending them. */
	installUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallResponse> {
		return this._post("/admin/update/install", {
			body: { target, force: options.force, confirmToken: options.confirmToken, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewUpdateRollback(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/update/rollback", {
			body: { target, force: options.force, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Same stream guard as `installUpdate` for a server rollback. */
	rollbackUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallResponse> {
		return this._post("/admin/update/rollback", {
			body: { target, force: options.force, confirmToken: options.confirmToken, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Stops an install that is still downloading, verifying or extracting; refused once files are being replaced. */
	cancelUpdate(target: AdminUpdateTarget, requestOptions?: RequestOptions): Promise<AdminUpdateCancelResponse> {
		return this._post("/admin/update/cancel", {
			body: { target },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getUpdateHistory(
		query?: { page?: number | undefined; limit?: number | undefined },
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateHistoryPage> {
		return this._get("/admin/update/history", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Plans the server and the web UI as one install. The returned token confirms both components. */
	previewInstallAll(
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallAllPreviewResponse> {
		return this._post("/admin/update/install", {
			body: { target: "all", force: options.force, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Installs both components under one confirmation. `force` restarts the server while streams play, as in `installUpdate`. */
	installAll(
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallAllResponse> {
		return this._post("/admin/update/install", {
			body: { target: "all", force: options.force, confirmToken: options.confirmToken, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Background Processes ─────────────────────────────────────────────────
	getProcesses(requestOptions?: RequestOptions): Promise<AdminProcessesResponse> {
		return this._get("/admin/system/processes", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getMetadataProviderConfigurations(requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this._get("/providers", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateMetadataProviderConfiguration(
		providerId: string,
		body: { priority?: number; enabled?: boolean },
		requestOptions?: RequestOptions,
	): Promise<MetadataProviderConfiguration> {
		return this._patch(`/providers/${this.segment(providerId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Persists provider priority order (first = highest priority). */
	reorderMetadataProviderConfigurations(providerIds: string[], requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this._put("/providers/order", {
			body: { providerIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getStats(requestOptions?: RequestOptions): Promise<AdminStats> {
		return this._get("/admin/system", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getCacheStats(requestOptions?: RequestOptions): Promise<AdminCacheStats> {
		return this._get("/admin/system/caches", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Previews or deletes the optimized image copies; the originals stay. Dry run is the default. */
	purgeImageCache(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<ImageCachePurgeResult> {
		return this._delete("/admin/system/caches/images", {
			query: options,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getAnalytics(days?: number, requestOptions?: RequestOptions): Promise<AdminAnalytics> {
		return this._get("/admin/analytics", {
			query: days ? { days } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getResources(query?: { hours?: number | undefined }, requestOptions?: RequestOptions): Promise<AdminResourcesResponse> {
		return this._get("/admin/system/resources", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getFfmpegCapabilities(requestOptions?: RequestOptions): Promise<AdminFfmpegCapabilities> {
		return this._get("/admin/system/ffmpeg", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshFfmpegCapabilities(requestOptions?: RequestOptions): Promise<AdminFfmpegCapabilities> {
		return this._post("/admin/system/ffmpeg/refresh", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	browseFilesystem(path?: string, requestOptions?: RequestOptions): Promise<AdminFilesystemBrowse> {
		return this._get("/admin/directories", {
			query: path ? { path } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getNotificationWebhook(requestOptions?: RequestOptions): Promise<NotificationWebhook> {
		return this._get("/admin/notification-webhook", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateNotificationWebhook(body: UpdateNotificationWebhookBody, requestOptions?: RequestOptions): Promise<NotificationWebhook> {
		return this._patch("/admin/notification-webhook", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Announcement ─────────────────────────────────────────────────────────
	getAnnouncement(requestOptions?: RequestOptions): Promise<Announcement | null> {
		return this._get("/admin/announcement", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Creates the banner when none exists and patches only the supplied fields otherwise; `link: null` clears the call to action. */
	updateAnnouncement(body: AdminUpdateAnnouncement, requestOptions?: RequestOptions): Promise<Announcement> {
		return this._put("/admin/announcement", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteAnnouncement(requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>("/admin/announcement", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPreMajorChecklist(requestOptions?: RequestOptions): Promise<PreMajorChecklist> {
		return this._get("/admin/system/upgrade-readiness", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
