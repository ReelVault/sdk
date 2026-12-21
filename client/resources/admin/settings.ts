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
			requestOptions,
		});
	}

	get(requestOptions?: RequestOptions): Promise<SystemSettingsGrouped> {
		return this._get("/admin/settings", {
			requestOptions,
		});
	}

	update(body: UpdateSystemSettings, requestOptions?: RequestOptions): Promise<SystemSettingsGrouped> {
		return this._patch("/admin/settings", {
			body,
			requestOptions,
		});
	}

	exportSystemSettings(requestOptions?: RequestOptions): Promise<SystemSettingsExport> {
		return this._get("/admin/settings/export", {
			requestOptions,
		});
	}

	previewSettingsImport(body: ImportSystemSettings, requestOptions?: RequestOptions): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/settings/import", {
			body: { ...body, dryRun: true },
			requestOptions,
		});
	}

	importSystemSettings(
		body: ImportSystemSettings & Omit<MaintenanceConfirmBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SystemSettingsGrouped> {
		return this._post("/admin/settings/import", {
			body: { ...body, dryRun: false },
			requestOptions,
		});
	}

	previewSettingsReset(body?: ResetSystemSettings, requestOptions?: RequestOptions): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/settings/reset", {
			body: { ...body, dryRun: true },
			requestOptions,
		});
	}

	resetSystemSettings(
		body?: ResetSystemSettings & Omit<Partial<MaintenanceConfirmBody>, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SystemSettingsGrouped> {
		return this._post("/admin/settings/reset", {
			body: { ...body, dryRun: false },
			requestOptions,
		});
	}

	getMaintenanceStatus(operationId: string, requestOptions?: RequestOptions): Promise<MaintenanceStatus> {
		return this._get(`/admin/maintenance-operations/${this.segment(operationId)}`, {
			requestOptions,
		});
	}

	// ─── System Updates ───────────────────────────────────────────────────────
	getUpdateStatus(requestOptions?: RequestOptions): Promise<AdminUpdateStatus> {
		return this._get("/admin/update", {
			requestOptions,
		});
	}

	checkForUpdates(requestOptions?: RequestOptions): Promise<AdminUpdateStatus> {
		return this._post("/admin/update/check", {
			body: undefined,
			requestOptions,
		});
	}

	previewUpdateInstall(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/update/install", {
			body: { target, force: options.force, dryRun: true },
			requestOptions,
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
			requestOptions,
		});
	}

	previewUpdateRollback(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<MaintenancePreviewResponse> {
		return this._post("/admin/update/rollback", {
			body: { target, force: options.force, dryRun: true },
			requestOptions,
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
			requestOptions,
		});
	}

	/** Stops an install that is still downloading, verifying or extracting; refused once files are being replaced. */
	cancelUpdate(target: AdminUpdateTarget, requestOptions?: RequestOptions): Promise<AdminUpdateCancelResponse> {
		return this._post("/admin/update/cancel", {
			body: { target },
			requestOptions,
		});
	}

	listUpdateHistory(
		query?: { page?: number | undefined; limit?: number | undefined },
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateHistoryPage> {
		return this._get("/admin/update/history", {
			query,
			requestOptions,
		});
	}

	/** Plans the server and the web UI as one install. The returned token confirms both components. */
	previewInstallAll(
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallAllPreviewResponse> {
		return this._post("/admin/update/install", {
			body: { target: "all", force: options.force, dryRun: true },
			requestOptions,
		});
	}

	/** Installs both components under one confirmation. `force` restarts the server while streams play, as in `installUpdate`. */
	installAll(
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallAllResponse> {
		return this._post("/admin/update/install", {
			body: { target: "all", force: options.force, confirmToken: options.confirmToken, dryRun: false },
			requestOptions,
		});
	}

	// ─── Background Processes ─────────────────────────────────────────────────
	listProcesses(requestOptions?: RequestOptions): Promise<AdminProcessesResponse> {
		return this._get("/admin/system/processes", {
			requestOptions,
		});
	}

	listProviderConfigurations(requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this._get("/providers", {
			requestOptions,
		});
	}

	updateProviderConfiguration(
		providerId: string,
		body: { priority?: number; enabled?: boolean },
		requestOptions?: RequestOptions,
	): Promise<MetadataProviderConfiguration> {
		return this._patch(`/providers/${this.segment(providerId)}`, {
			body,
			requestOptions,
		});
	}

	/** Persists provider priority order (first = highest priority). */
	reorderProviderConfigurations(providerIds: string[], requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this._put("/providers/order", {
			body: { providerIds },
			requestOptions,
		});
	}

	getStats(requestOptions?: RequestOptions): Promise<AdminStats> {
		return this._get("/admin/system", {
			requestOptions,
		});
	}

	getCacheStats(requestOptions?: RequestOptions): Promise<AdminCacheStats> {
		return this._get("/admin/system/caches", {
			requestOptions,
		});
	}

	/** Previews or deletes the optimized image copies; the originals stay. Dry run is the default. */
	purgeImageCache(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<ImageCachePurgeResult> {
		return this._delete("/admin/system/caches/images", {
			query: options,
			requestOptions,
		});
	}

	getAnalytics(days?: number, requestOptions?: RequestOptions): Promise<AdminAnalytics> {
		return this._get("/admin/analytics", {
			query: days ? { days } : undefined,
			requestOptions,
		});
	}

	getResources(query?: { hours?: number | undefined }, requestOptions?: RequestOptions): Promise<AdminResourcesResponse> {
		return this._get("/admin/system/resources", {
			query,
			requestOptions,
		});
	}

	getFfmpegCapabilities(requestOptions?: RequestOptions): Promise<AdminFfmpegCapabilities> {
		return this._get("/admin/system/ffmpeg", {
			requestOptions,
		});
	}

	refreshFfmpegCapabilities(requestOptions?: RequestOptions): Promise<AdminFfmpegCapabilities> {
		return this._post("/admin/system/ffmpeg/refresh", {
			body: undefined,
			requestOptions,
		});
	}

	browseFilesystem(path?: string, requestOptions?: RequestOptions): Promise<AdminFilesystemBrowse> {
		return this._get("/admin/directories", {
			query: path ? { path } : undefined,
			requestOptions,
		});
	}

	getNotificationWebhook(requestOptions?: RequestOptions): Promise<NotificationWebhook> {
		return this._get("/admin/notification-webhook", {
			requestOptions,
		});
	}

	updateNotificationWebhook(body: UpdateNotificationWebhookBody, requestOptions?: RequestOptions): Promise<NotificationWebhook> {
		return this._patch("/admin/notification-webhook", {
			body,
			requestOptions,
		});
	}

	// ─── Announcement ─────────────────────────────────────────────────────────
	getAnnouncement(requestOptions?: RequestOptions): Promise<Announcement | null> {
		return this._get("/admin/announcement", {
			requestOptions,
		});
	}

	/** Creates the banner when none exists and patches only the supplied fields otherwise; `link: null` clears the call to action. */
	updateAnnouncement(body: AdminUpdateAnnouncement, requestOptions?: RequestOptions): Promise<Announcement> {
		return this._put("/admin/announcement", {
			body,
			requestOptions,
		});
	}

	deleteAnnouncement(requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>("/admin/announcement", {
			requestOptions,
		});
	}

	getPreMajorChecklist(requestOptions?: RequestOptions): Promise<PreMajorChecklist> {
		return this._get("/admin/system/upgrade-readiness", {
			requestOptions,
		});
	}
}
