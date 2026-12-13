import type { AdminAnalytics } from "@sdk/common/activity";
import type {
	AdminAuditOptions,
	AdminAuditPage,
	AdminAuditSummary,
	AdminCacheStats,
	AdminCreateUser,
	AdminCreateUserProfile,
	AdminDatabaseBackup,
	AdminFilesystemBrowse,
	AdminLogFileInfo,
	AdminLogsPage,
	AdminResourcesResponse,
	AdminSetUserPassword,
	AdminStats,
	AdminUpdateCancelResponse,
	AdminUpdateHistoryPage,
	AdminUpdateInstallAllPreviewResponse,
	AdminUpdateInstallAllResponse,
	AdminUpdateInstallResponse,
	AdminUpdateStatus,
	AdminUpdateTarget,
	AdminUpdateUserProfile,
	AdminUser,
	AdminUserProfile,
	AdminUserSessionsPage,
	AdminUsersPage,
	DatabaseIntegrity,
	DatabaseMigrationStatus,
	DerivativesSummary,
	ImageCachePurgeResult,
	NotificationWebhook,
	RegistrationInvite,
	RegistrationInvitesPage,
	RevokeUsersSessions,
	RevokeUsersSessionsResult,
	TrickplayDeleteResult,
	TrickplayOrphanDeleteRequest,
	TrickplayOrphanDeleteResult,
	TrickplayRegenerateRequest,
	TrickplayRegenerationQueued,
	TrickplayRegenerationReport,
	TrickplayStats,
	TrickplayStorageMigrationRequest,
	TrickplayStorageMigrationResult,
	UpdateNotificationWebhookBody,
} from "@sdk/common/admin";
import type { BackupTargetResult, BackupTargetView } from "@sdk/common/admin-backup-targets";
import type {
	AdminAuditExportQuery,
	OrphanSidecar,
	OrphanSidecarsQuery,
	PreMajorChecklist,
	SidecarRebuildBody,
	SidecarRebuildPreview,
	SidecarRebuildResult,
} from "@sdk/common/admin-client-contracts";
import type {
	CurationBlockBody,
	CurationBlockResult,
	CurationCandidatesQuery,
	CurationCandidatesResponse,
	CurationDecodeCheckBody,
	CurationFinding,
	CurationFindingsQuery,
	CurationIgnoreBody,
	CurationIgnoreResult,
	CurationImportBody,
	CurationImportResult,
	CurationMatchBody,
	CurationMatchResult,
} from "@sdk/common/admin-curation";
import type { AdminDatabaseRestorePreview, AdminDatabaseRestoreWithManifest } from "@sdk/common/admin-database";
import type {
	AdminEndedLiveSessionsResponse,
	AdminLiveActivityResponse,
	BulkTerminateSessions,
	BulkTerminateSessionsResult,
} from "@sdk/common/admin-live-activity";
import type { MaintenanceConfirmBody, MaintenancePreviewResponse, MaintenanceStatus } from "@sdk/common/admin-maintenance";
import type {
	MetadataMergePreview,
	MetadataMergeResult,
	MetadataSplitBody,
	MetadataSplitPreview,
	MetadataSplitResult,
} from "@sdk/common/admin-merge-split";
import type {
	SeriesProgressTransferBody as ProgressTransferBody,
	SeriesProgressTransferPreview as ProgressTransferPreview,
	SeriesProgressTransferResult as ProgressTransferResult,
} from "@sdk/common/admin-progress-transfer";
import type {
	AdminAuditQuery,
	AdminDownloadJobsQuery,
	AdminLogsQuery,
	AdminUsersQuery,
	AdminWorkerJobsQuery,
} from "@sdk/common/admin-queries";
import type { AdminCreateAnnouncement, AdminUpdateAnnouncement, Announcement } from "@sdk/common/announcement";
import type { SuccessResponse } from "@sdk/common/api";
import type { ApiKey, ApiKeyCreated, CreateApiKeyRequest, UpdateApiKeyRequest } from "@sdk/common/api-keys";
import type { AdminDownloadsResponse, AutoDeletePreview } from "@sdk/common/downloads";
import type { AdminFfmpegCapabilities } from "@sdk/common/ffmpeg-capabilities";
import type { SelectFields } from "@sdk/common/fields";
import type {
	AdminUserFull,
	CancelAllResponse,
	CancelWorkerResponse,
	DeletedOrphanSidecarsResponse,
	DeleteProfilePolicyResponse,
	EnqueuedCountResponse,
	GenerateTrickplayResponse,
	LogCleanupResult,
	MovedOrphanSidecarsResponse,
	PluginArtifactStats,
	ResumeWorkerOperationResponse,
	RunWorkerResponse,
	UninstallPluginResult,
} from "@sdk/common/operation-results";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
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
import type { AdminProcessesResponse } from "@sdk/common/processes";
import type {
	ContentRatingCatalog,
	CreateProfilePolicy,
	ProfilePolicy,
	ProfilePolicyRuleDefinition,
	ProfilePolicyTemplate,
	UpdateProfilePolicy,
} from "@sdk/common/profile-policy.types";
import type { ProfilePreferences, UpdateProfilePreferences } from "@sdk/common/profile-preferences.types";
import type { MetadataProviderConfiguration } from "@sdk/common/providers";
import type { RemoteAccessDiagnostics } from "@sdk/common/remote-access";
import type {
	ImportSystemSettings,
	ResetSystemSettings,
	SystemSettingsExport,
	SystemSettingsGrouped,
	UpdateSystemSettings,
} from "@sdk/common/settings";
import type { UserByIdQuery, UserByIdResponse } from "@sdk/common/user.types";
import type {
	OperationQueuedResponse,
	PurgeWorkerHistoryOptions,
	PurgeWorkerHistoryResponse,
	UpdateWorkerBody,
	UpdateWorkerResult,
	WorkerCategory,
	WorkerCategoryRunResponse,
	WorkerJob,
	WorkerOperation,
	WorkerOperationJobsResponse,
	WorkerRetryResponse,
	WorkerSummary,
	WorkerWatchdogState,
} from "@sdk/common/workers";
import { BaseResource } from "../core/base-resource";
import { NetworkError, ReelVaultError, TimeoutError } from "../core/errors";
import { buildUrl } from "../core/utils";

/** Audit keeps its legacy `page`/`limit`, `ipAddress` and `requestId` parameters alongside the shared query. */
type AdminAuditQueryParams = AdminAuditQuery &
	PaginationQuery & {
		ipAddress?: string | undefined;
		requestId?: string | undefined;
	};

export class AdminClient extends BaseResource {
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
		return this._get(`/admin/maintenance-operations/${encodeURIComponent(operationId)}`);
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

	// ─── Workers & Schedules ──────────────────────────────────────────────────
	getWorkers(): Promise<WorkerSummary[]> {
		return this._get("/admin/workers");
	}

	runWorker(workerId: string, data?: unknown): Promise<RunWorkerResponse> {
		return this._post(`/admin/workers/${workerId}/run`, { body: data });
	}

	runWorkerCategory(category: WorkerCategory): Promise<WorkerCategoryRunResponse> {
		return this._post("/admin/workers/bulk-run", { body: { category } });
	}

	cancelWorker(workerId: string): Promise<CancelWorkerResponse> {
		return this._post(`/admin/workers/${workerId}/cancel`, { body: undefined });
	}

	cancelAllWorkers(options: { dryRun?: boolean } = {}): Promise<CancelAllResponse> {
		return this._post("/admin/workers/bulk-cancel", { body: options });
	}

	resumeWorkerOperation(operationId: string): Promise<ResumeWorkerOperationResponse> {
		return this._post(`/admin/operations/${operationId}/resume`, { body: undefined });
	}

	/** Pauses or resumes a worker's scheduled runs and/or replaces its triggers; returns the resulting schedule state. */
	updateWorker(workerId: string, body: UpdateWorkerBody): Promise<UpdateWorkerResult> {
		return this._patch(`/admin/workers/${workerId}`, { body });
	}

	purgeWorkerHistory(options?: PurgeWorkerHistoryOptions): Promise<PurgeWorkerHistoryResponse> {
		return this._post("/admin/jobs/bulk-delete", { body: options ?? {} });
	}

	// ─── Worker Jobs ──────────────────────────────────────────────────────────
	getWorkerJobs(query?: AdminWorkerJobsQuery): Promise<PaginatedResponse<WorkerJob>> {
		return this._get("/admin/jobs", { query });
	}

	cancelWorkerJob(jobId: string): Promise<SuccessResponse> {
		return this._post(`/admin/jobs/${jobId}/cancel`, { body: undefined });
	}

	retryWorkerJob(jobId: string): Promise<WorkerRetryResponse> {
		return this._post(`/admin/jobs/${jobId}/retry`, { body: undefined });
	}

	getWorkerWatchdog(): Promise<WorkerWatchdogState> {
		return this._get("/admin/workers/watchdog");
	}

	// ─── Worker Operations (Batches) ──────────────────────────────────────────
	getWorkerOperations(query?: {
		page?: number | undefined;
		limit?: number | undefined;
		status?: "pending" | "running" | "completed" | "failed" | "cancelled" | "active" | undefined;
	}): Promise<PaginatedResponse<WorkerOperation>> {
		return this._get("/admin/operations", { query });
	}

	getWorkerOperation(operationId: string): Promise<WorkerOperation> {
		return this._get(`/admin/operations/${operationId}`);
	}

	getWorkerOperationJobs(
		operationId: string,
		query?: {
			page?: number | undefined;
			limit?: number | undefined;
			status?: "pending" | "running" | "completed" | "failed" | "cancelled" | undefined;
			q?: string | undefined;
		},
	): Promise<WorkerOperationJobsResponse> {
		return this._get(`/admin/operations/${operationId}/jobs`, { query });
	}

	cancelWorkerOperation(operationId: string): Promise<SuccessResponse> {
		return this._post(`/admin/operations/${operationId}/cancel`, { body: undefined });
	}

	cancelAllWorkerOperations(options: { dryRun?: boolean } = {}): Promise<CancelAllResponse> {
		return this._post("/admin/operations/bulk-cancel", { body: options });
	}

	// ─── Background Processes ─────────────────────────────────────────────────
	getProcesses(): Promise<AdminProcessesResponse> {
		return this._get("/admin/system/processes");
	}

	getUsers(query?: AdminUsersQuery): Promise<AdminUsersPage> {
		return this._get("/admin/users", { query });
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	getUserSessions(userId: string, query?: { page?: number; limit?: number }): Promise<AdminUserSessionsPage> {
		return this._get("/admin/sessions", { query: { ...query, userId } });
	}

	revokeUserSession(sessionId: string): Promise<void> {
		return this._delete<void>(`/admin/sessions/${sessionId}`);
	}

	/** Issues a single-use registration invite; the token is only in this reply. */
	createRegistrationInvite(): Promise<RegistrationInvite> {
		return this._post("/admin/registration-invites", { body: undefined });
	}

	/** The invites that can still be used, without their tokens. */
	listRegistrationInvites(): Promise<RegistrationInvitesPage> {
		return this._get("/admin/registration-invites");
	}

	revokeRegistrationInvite(inviteId: string): Promise<void> {
		return this._delete<void>(`/admin/registration-invites/${inviteId}`);
	}

	revokeUsersSessions(body: RevokeUsersSessions): Promise<RevokeUsersSessionsResult> {
		return this._post("/admin/sessions/bulk-revoke", { body });
	}

	getUser<F extends string>(userId: string, query?: UserByIdQuery<F>): Promise<SelectFields<UserByIdResponse, F>> {
		return this._get(`/admin/users/${userId}`, { query });
	}

	getUserFull(userId: string): Promise<AdminUserFull> {
		return this._get(`/admin/users/${userId}/full`);
	}

	createUser(body: AdminCreateUser): Promise<AdminUser> {
		return this._post(`/admin/users`, { body });
	}

	updateUser(userId: string, body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null }): Promise<AdminUser> {
		return this._patch(`/admin/users/${userId}`, { body });
	}

	setUserPassword(userId: string, body: AdminSetUserPassword): Promise<void> {
		return this._put<void>(`/admin/users/${userId}/password`, { body });
	}

	deleteUser(userId: string): Promise<SuccessResponse> {
		return this._delete(`/admin/users/${userId}`);
	}

	getUserProfiles(userId: string): Promise<AdminUserProfile[]> {
		return this._get(`/admin/users/${userId}/profiles`);
	}

	// ─── Profile policies ────────────────────────────────────────────────────
	listProfilePolicies(): Promise<ProfilePolicy[]> {
		return this._get("/admin/profile-policies");
	}

	createProfilePolicy(body: CreateProfilePolicy): Promise<ProfilePolicy> {
		return this._post("/admin/profile-policies", { body });
	}

	updateProfilePolicy(id: string, body: UpdateProfilePolicy): Promise<ProfilePolicy> {
		return this._patch(`/admin/profile-policies/${encodeURIComponent(id)}`, { body });
	}

	/** Profiles that used the policy become unrestricted. */
	deleteProfilePolicy(id: string): Promise<DeleteProfilePolicyResponse> {
		return this._delete(`/admin/profile-policies/${encodeURIComponent(id)}`);
	}

	/** Every rule a policy can set, from core and enabled plugins; render the policy editor from these. */
	getProfilePolicyRules(): Promise<ProfilePolicyRuleDefinition[]> {
		return this._get("/admin/profile-policies/rules");
	}

	getProfilePolicyTemplates(): Promise<ProfilePolicyTemplate[]> {
		return this._get("/admin/profile-policies/templates");
	}

	getContentRatings(): Promise<ContentRatingCatalog> {
		return this._get("/admin/profile-policies/ratings");
	}

	createUserProfile(userId: string, body: AdminCreateUserProfile): Promise<AdminUserProfile> {
		return this._post(`/admin/users/${userId}/profiles`, { body });
	}

	updateUserProfile(userId: string, profileId: string, body: AdminUpdateUserProfile): Promise<AdminUserProfile> {
		return this._patch(`/admin/users/${userId}/profiles/${profileId}`, { body });
	}

	deleteUserProfile(userId: string, profileId: string): Promise<SuccessResponse> {
		return this._delete(`/admin/users/${userId}/profiles/${profileId}`);
	}

	getUserProfilePreferences(userId: string, profileId: string): Promise<ProfilePreferences> {
		return this._get(`/admin/users/${userId}/profiles/${profileId}/preferences`);
	}

	updateUserProfilePreferences(userId: string, profileId: string, body: UpdateProfilePreferences): Promise<ProfilePreferences> {
		return this._patch(`/admin/users/${userId}/profiles/${profileId}/preferences`, { body });
	}

	resetUserProfilePreferences(userId: string, profileId: string): Promise<ProfilePreferences> {
		return this._delete(`/admin/users/${userId}/profiles/${profileId}/preferences`);
	}

	getMetadataProviderConfigurations(): Promise<MetadataProviderConfiguration[]> {
		return this._get("/admin/providers");
	}

	updateMetadataProviderConfiguration(
		providerId: string,
		body: { priority?: number; enabled?: boolean },
	): Promise<MetadataProviderConfiguration> {
		return this._patch(`/admin/providers/${providerId}`, { body });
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

	/** Link to a session's log archive (ZIP). The browser opens it with the session cookie, as it does for the log bundle. */
	getLiveSessionLogUrl(sessionId: string): string {
		return this.apiUrl(`/admin/live-activity/${encodeURIComponent(sessionId)}/log`).toString();
	}

	/** The most recently ended playback sessions, newest first; `limit` caps how many come back. */
	getEndedLiveSessions(options: { limit?: number } = {}): Promise<AdminEndedLiveSessionsResponse> {
		return this._get("/admin/live-activity/history", {
			query: options.limit === undefined ? undefined : { limit: String(options.limit) },
		});
	}

	getLiveActivity(): Promise<AdminLiveActivityResponse> {
		return this._get("/admin/live-activity");
	}

	terminateLiveStreams(body: BulkTerminateSessions): Promise<BulkTerminateSessionsResult> {
		return this._post("/admin/live-activity/terminate", { body });
	}

	terminateLiveStream(sessionId: string, reason?: string): Promise<void> {
		return this._delete<void>(`/admin/live-activity/${sessionId}`, { query: reason ? { reason } : undefined });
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

	getPluginConfig(pluginId: string): Promise<PluginConfigDetails> {
		return this._get(`/admin/plugins/${pluginId}/config`);
	}

	updatePluginConfig(pluginId: string, body: Record<string, unknown>): Promise<PluginConfigDetails> {
		return this._put(`/admin/plugins/${pluginId}/config`, { body });
	}

	setPluginsEnabled(body: PluginBulkStateBody): Promise<PluginBulkStateResult> {
		return this._post("/admin/plugins/bulk-update", { body });
	}

	setPluginPinned(pluginId: string, pinned: boolean): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${encodeURIComponent(pluginId)}`, { body: { pinned } });
	}

	setPluginCsp(pluginId: string, enabled: boolean): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${encodeURIComponent(pluginId)}`, { body: { cspEnabled: enabled } });
	}

	resetPluginConfig(pluginId: string, body: ResetPluginConfigBody = {}): Promise<PluginConfigDetails> {
		return this._delete(`/admin/plugins/${pluginId}/config`, { body });
	}

	exportPluginConfig(pluginId: string): Promise<PluginConfigExport> {
		return this._get(`/admin/plugins/${pluginId}/config/export`);
	}

	importPluginConfig(pluginId: string, body: PluginConfigExport): Promise<PluginConfigDetails> {
		return this._post(`/admin/plugins/${pluginId}/config/import`, { body });
	}

	getLogFiles(): Promise<AdminLogFileInfo[]> {
		return this._get("/admin/log-files");
	}

	getLogs(query?: AdminLogsQuery): Promise<AdminLogsPage> {
		return this._get("/admin/logs", { query });
	}

	getAuditSummary(query?: {
		action?: "create" | "update" | "delete" | undefined;
		resourceType?: string | undefined;
		actorUserId?: string | undefined;
		ipAddress?: string | undefined;
		requestId?: string | undefined;
		q?: string | undefined;
		from?: string | undefined;
		to?: string | undefined;
		limit?: number | undefined;
	}): Promise<AdminAuditSummary> {
		return this._get("/admin/audit/summary", { query });
	}

	getAudit(query?: AdminAuditQueryParams): Promise<AdminAuditPage> {
		return this._get("/admin/audit", { query });
	}

	getAuditOptions(): Promise<AdminAuditOptions> {
		return this._get("/admin/audit/facets");
	}

	deleteLogFile(fileId: string): Promise<SuccessResponse> {
		return this._delete(`/admin/log-files/${encodeURIComponent(fileId)}`);
	}

	/** With `dryRun` the call only counts the log files that would be removed. */
	cleanupLogs(retentionDays?: number, options: { dryRun?: boolean | undefined } = {}): Promise<LogCleanupResult> {
		const body = { ...(retentionDays ? { olderThanDays: retentionDays } : {}), ...(options.dryRun ? { dryRun: true } : {}) };

		return this._post("/admin/log-files/bulk-delete", { body });
	}

	// ─── Trickplay ────────────────────────────────────────────────────────────
	/** Removes the core trickplay previews of one media file. */
	deleteTrickplay(mediaFileId: string): Promise<TrickplayDeleteResult> {
		return this._delete(`/admin/media-files/${encodeURIComponent(mediaFileId)}/trickplay`);
	}

	/** Removes the core trickplay previews of up to 500 media files at once. */
	deleteTrickplayMany(mediaFileIds: string[], options: { dryRun?: boolean | undefined } = {}): Promise<TrickplayDeleteResult> {
		return this._post("/admin/trickplay/bulk-delete", { body: { mediaFileIds, dryRun: options.dryRun } });
	}

	/** Artifact rows per owner (core or plugin) and kind. */
	getArtifactStats(): Promise<PluginArtifactStats> {
		return this._get("/admin/trickplay/artifacts");
	}

	getTrickplayStats(): Promise<TrickplayStats> {
		return this._get("/admin/trickplay");
	}

	/** Where generated derivatives live and which old directories are unreachable. */
	getDerivativesSummary(): Promise<DerivativesSummary> {
		return this._get("/admin/derivatives");
	}

	migrateTrickplayStorage(body: TrickplayStorageMigrationRequest): Promise<TrickplayStorageMigrationResult> {
		return this._post("/admin/derivatives/trickplay/bulk-migrate", { body });
	}

	deleteOrphanTrickplayStorage(body: TrickplayOrphanDeleteRequest): Promise<TrickplayOrphanDeleteResult> {
		return this._post("/admin/derivatives/trickplay/orphans/bulk-delete", { body });
	}

	regenerateTrickplay(body: TrickplayRegenerateRequest): Promise<TrickplayRegenerationQueued> {
		return this._post("/admin/trickplay/bulk-regenerate", { body });
	}

	getTrickplayRegenerationReport(operationId: string): Promise<TrickplayRegenerationReport> {
		return this._get(`/admin/operations/${operationId}/report`);
	}

	generateAllTrickplay(): Promise<EnqueuedCountResponse> {
		return this._post("/admin/trickplay/bulk-generate", { body: undefined });
	}

	/** The server queues the sweep (202); older servers still answer with a partial count (200). */
	deleteOrphanMetadata(): Promise<OperationQueuedResponse | { count: number }> {
		return this._delete("/admin/metadata/orphans");
	}

	refreshMetadata(metadataId?: string, metadataIds?: string[]): Promise<OperationQueuedResponse> {
		const body = metadataIds ? { metadataIds } : {};
		if (!metadataIds && metadataId) {
			return this._post("/admin/refresh-metadata", { body: { metadataId } });
		}

		return this._post("/admin/refresh-metadata", { body });
	}

	browseFilesystem(path?: string): Promise<AdminFilesystemBrowse> {
		return this._get("/admin/directories", { query: path ? { path } : undefined });
	}

	getDatabaseBackups(): Promise<AdminDatabaseBackup[]> {
		return this._get("/admin/database/backups");
	}

	createDatabaseBackup(): Promise<AdminDatabaseBackup> {
		return this._post("/admin/database/backups", { body: undefined });
	}

	/** Stores an uploaded SQLite backup; the server refuses it unless backup upload is turned on in system settings. */
	uploadDatabaseBackup(file: Blob): Promise<AdminDatabaseBackup> {
		const body = new FormData();
		body.set("file", file, "backup.sqlite");

		return this._post("/admin/database/backups/upload", { body });
	}

	/** Runs SQLite's quick consistency check on the live database. */
	getNotificationWebhook(): Promise<NotificationWebhook> {
		return this._get("/admin/notification-webhook");
	}

	updateNotificationWebhook(body: UpdateNotificationWebhookBody): Promise<NotificationWebhook> {
		return this._patch("/admin/notification-webhook", { body });
	}

	getDatabaseIntegrity(): Promise<DatabaseIntegrity> {
		return this._get("/admin/database/integrity");
	}

	/** Lists the migrations this server ships and how many the database has applied. */
	getDatabaseMigrations(): Promise<DatabaseMigrationStatus> {
		return this._get("/admin/database/migrations");
	}

	/** Refreshes SQLite's planner statistics (`PRAGMA optimize`). */
	optimizeDatabase(): Promise<SuccessResponse> {
		return this._post("/admin/database/optimize", { body: undefined });
	}

	deleteDatabaseBackup(fileName: string): Promise<SuccessResponse> {
		return this._delete(`/admin/database/backups/${fileName}`);
	}

	restoreDatabase(
		fileName: string,
		options: {
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
			confirmToken?: string | undefined;
		} = {},
	): Promise<AdminDatabaseRestoreWithManifest> {
		return this._post("/admin/database/restore", {
			body: { fileName, force: options.force, pathRemap: options.pathRemap, confirmToken: options.confirmToken, dryRun: false },
		});
	}

	getApiKeys(): Promise<ApiKey[]> {
		return this._get("/admin/api-keys");
	}

	createApiKey(body: CreateApiKeyRequest): Promise<ApiKeyCreated> {
		return this._post("/admin/api-keys", { body });
	}

	updateApiKey(id: string, body: UpdateApiKeyRequest): Promise<ApiKey> {
		return this._patch(`/admin/api-keys/${id}`, { body });
	}

	rotateApiKey(id: string): Promise<ApiKeyCreated> {
		return this._post(`/admin/api-keys/${id}/rotate`, { body: undefined });
	}

	revokeApiKey(id: string): Promise<void> {
		return this._delete<void>(`/admin/api-keys/${id}`);
	}

	/** Declared vs runtime contributions and live quota use for one plugin. */
	getPluginContributions(pluginId: string): Promise<PluginContributionsView> {
		return this._get(`/admin/plugins/${encodeURIComponent(pluginId)}/contributions`);
	}

	getPlugins(): Promise<PluginAdminStatus[]> {
		return this._get("/admin/plugins");
	}

	reloadPlugins(): Promise<PluginAdminStatus[]> {
		return this._post("/admin/plugins/bulk-reload", { body: undefined });
	}

	enablePlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${encodeURIComponent(pluginId)}`, { body: { enabled: true } });
	}

	disablePlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this._patch(`/admin/plugins/${encodeURIComponent(pluginId)}`, { body: { enabled: false } });
	}

	/** The manifest declarations, stored consent and the server's approve/revoke decisions. */
	getPluginGrant(pluginId: string): Promise<PluginGrantView> {
		return this._get(`/admin/plugins/${pluginId}/grant`);
	}

	/** Omitting `capabilities` grants every declared capability. */
	approvePluginGrant(pluginId: string, body: ApprovePluginGrantBody = {}): Promise<PluginGrantView> {
		return this._put(`/admin/plugins/${pluginId}/grant`, { body });
	}

	revokePluginGrant(pluginId: string): Promise<PluginGrantView> {
		return this._delete(`/admin/plugins/${pluginId}/grant`);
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
		return this._delete(`/admin/plugins/${encodeURIComponent(pluginId)}/call-stats`, { body });
	}

	getPluginUiSettings(pluginId: string): Promise<PluginUiSettings> {
		return this._get(`/admin/plugins/${pluginId}/ui`);
	}

	updatePluginUiSettings(pluginId: string, body: UpdatePluginUiSettingsBody): Promise<PluginUiSettings> {
		return this._put(`/admin/plugins/${pluginId}/ui`, { body });
	}

	/** Clears every switch so the plugin's whole UI is visible again. */
	resetPluginUiSettings(pluginId: string): Promise<PluginUiSettings> {
		return this._delete(`/admin/plugins/${pluginId}/ui`);
	}

	reloadPlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this._post(`/admin/plugins/${pluginId}/reload`, { body: undefined });
	}

	// ─── Plugin catalog ───────────────────────────────────────────────────────
	getPluginRepositories(): Promise<PluginRepository[]> {
		return this._get("/admin/plugin-repositories");
	}

	createPluginRepository(body: { name: string; url: string; token?: string }): Promise<PluginRepository> {
		return this._post("/admin/plugin-repositories", { body });
	}

	updatePluginRepository(repositoryId: string, body: UpdatePluginRepositoryBody): Promise<PluginRepository> {
		return this._patch(`/admin/plugin-repositories/${repositoryId}`, { body });
	}

	deletePluginRepository(repositoryId: string): Promise<void> {
		return this._delete<void>(`/admin/plugin-repositories/${repositoryId}`);
	}

	refreshPluginRepository(repositoryId: string): Promise<PluginRepository> {
		return this._post(`/admin/plugin-repositories/${repositoryId}/refresh`, { body: undefined });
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

	uninstallPlugin(pluginId: string, options: { dryRun?: boolean; confirm?: string } = {}): Promise<UninstallPluginResult> {
		return this._delete(`/admin/plugins/${encodeURIComponent(pluginId)}`, { body: options });
	}

	getDownloadJobs(query?: AdminDownloadJobsQuery): Promise<AdminDownloadsResponse> {
		return this._get("/admin/downloads", { query });
	}

	deleteDownloadJob(jobId: string): Promise<void> {
		return this._delete<void>(`/admin/downloads/${encodeURIComponent(jobId)}`);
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

	// ─── Audit, dashboard and reports ────────────────────────────────────────
	/** Downloads the matching audit entries as CSV or JSON Lines; the raw response keeps the attachment headers. */
	exportAudit(query?: AdminAuditExportQuery): Promise<Response> {
		return this._requestRaw("/admin/audit/export", { query });
	}

	getDiagnostics(): Promise<Response> {
		return this._requestRaw("/admin/system/diagnostics");
	}

	getPreMajorChecklist(): Promise<PreMajorChecklist> {
		return this._get("/admin/system/upgrade-readiness");
	}

	exportResources(query?: { hours?: number | undefined; format?: "csv" | "json" | undefined }): Promise<Response> {
		return this._requestRaw("/admin/system/resources/export", { query });
	}

	// ─── Offsite backups ──────────────────────────────────────────────────────
	/** Targets are configured via the `system.database.backupTargets` system setting; this lists them with their last run status. */
	getBackupTargets(): Promise<BackupTargetView[]> {
		return this._get("/admin/backup-targets");
	}

	testBackupTarget(id: string): Promise<BackupTargetResult> {
		return this._post(`/admin/backup-targets/${encodeURIComponent(id)}/test`, { body: undefined });
	}

	runBackupTarget(id: string): Promise<BackupTargetResult> {
		return this._post(`/admin/backup-targets/${encodeURIComponent(id)}/run`, { body: undefined });
	}

	/** Downloads a stored SQLite backup; `X-Backup-Manifest-Status` reports its manifest state. */
	downloadDatabaseBackup(fileName: string): Promise<Response> {
		return this._requestRaw(`/admin/database/backups/${encodeURIComponent(fileName)}`);
	}

	/** Read-only validation of a restore: row counts, migrations, streams, disk space and the path remap plan. */
	previewDatabaseRestore(body: {
		fileName: string;
		force?: boolean | undefined;
		pathRemap?: Array<{ from: string; to: string }> | undefined;
	}): Promise<AdminDatabaseRestorePreview & MaintenancePreviewResponse> {
		return this._post("/admin/database/restore", { body: { ...body, dryRun: true } });
	}

	getDownloadsAutoDeletePreview(): Promise<AutoDeletePreview> {
		return this._get("/admin/downloads/auto-delete");
	}

	// ─── Logs and live sessions ───────────────────────────────────────────────
	/** Downloads the FFmpeg log archive of a live or recently ended session. */
	getLiveSessionLog(sessionId: string): Promise<Response> {
		return this._requestRaw(`/admin/live-activity/${encodeURIComponent(sessionId)}/log`);
	}

	getLogsBundle(): Promise<Response> {
		return this._requestRaw("/admin/log-files/bundle");
	}

	downloadLog(fileId: string): Promise<Response> {
		return this._requestRaw(`/admin/log-files/${encodeURIComponent(fileId)}`);
	}

	// ─── Plugins ──────────────────────────────────────────────────────────────
	/** Uploads a plugin archive using fetch; use `installPluginArchive` for upload-progress events. */
	installPluginUpload(file: Blob): Promise<InstallCatalogPluginResponse> {
		const body = new FormData();
		body.set("file", file, "plugin.upload");

		return this._post("/admin/plugins/uploads", { body });
	}

	getPlugin<F extends string>(pluginId: string, query?: PluginByIdQuery<F>): Promise<SelectFields<PluginByIdResponse, F>> {
		return this._get(`/admin/plugins/${encodeURIComponent(pluginId)}`, { query });
	}

	// ─── Sidecars ─────────────────────────────────────────────────────────────
	getOrphanSidecars(query?: OrphanSidecarsQuery): Promise<PaginatedResponse<OrphanSidecar>> {
		return this._get("/admin/sidecars/orphans", { query });
	}

	deleteOrphanSidecars(body: {
		libraryId: string;
		paths: string[];
		confirm?: boolean | undefined;
	}): Promise<DeletedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-delete", { body });
	}

	moveOrphanSidecars(body: { libraryId: string; paths: string[]; targetFolder: string }): Promise<MovedOrphanSidecarsResponse> {
		return this._post("/admin/sidecars/orphans/bulk-move", { body });
	}

	exportOrphanSidecars(query?: OrphanSidecarsQuery & { format?: string | undefined }): Promise<Response> {
		return this._requestRaw("/admin/sidecars/orphans/export", { query });
	}

	rebuildSidecars(body: SidecarRebuildBody): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", { body });
	}

	previewSidecarRebuild(body: SidecarRebuildBody): Promise<SidecarRebuildPreview> {
		return this._post("/admin/sidecars/rebuild", { body: { ...body, dryRun: true } });
	}

	saveSidecars(body: { metadataId: string; noOverwrite?: boolean | undefined }): Promise<SidecarRebuildResult> {
		return this._post("/admin/sidecars/rebuild", { body: { metadataIds: [body.metadataId], noOverwrite: body.noOverwrite } });
	}

	// ─── Trickplay, transfers, curation and worker jobs ──────────────────────
	generateTrickplay(mediaFileId: string): Promise<GenerateTrickplayResponse> {
		return this._post(`/admin/media-files/${encodeURIComponent(mediaFileId)}/trickplay`, { body: undefined });
	}

	previewProgressTransfer(userId: string, body: ProgressTransferBody): Promise<ProgressTransferPreview> {
		return this._post(`/admin/users/${encodeURIComponent(userId)}/profiles/progress-transfer`, { body: { ...body, dryRun: true } });
	}

	transferProgress(userId: string, body: ProgressTransferBody): Promise<ProgressTransferResult> {
		return this._post(`/admin/users/${encodeURIComponent(userId)}/profiles/progress-transfer`, { body });
	}

	getCurationFindings(query?: CurationFindingsQuery): Promise<PaginatedResponse<CurationFinding>> {
		return this._get("/admin/curation/findings", { query });
	}

	matchCurationFindings(body: CurationMatchBody): Promise<CurationMatchResult> {
		return this._post("/admin/curation/findings/bulk-match", { body });
	}

	blockCurationPaths(body: CurationBlockBody): Promise<CurationBlockResult> {
		return this._post("/admin/curation/findings/bulk-block", { body });
	}

	importCurationFinding(body: CurationImportBody): Promise<CurationImportResult> {
		return this._post("/admin/curation/import", { body });
	}

	/** Ignores findings of one source until they are restored (`ignored: false`). */
	ignoreCurationFindings(body: CurationIgnoreBody): Promise<CurationIgnoreResult> {
		return this._post("/admin/curation/findings/bulk-ignore", { body });
	}

	/** Searches the providers for the title parsed from a scan finding's file name; runs only when called. */
	getCurationCandidates(query: CurationCandidatesQuery): Promise<CurationCandidatesResponse> {
		return this._get("/admin/curation/findings/candidates", { query });
	}

	/** Queues the metadata match audit over the whole catalog; suspect files become `audit` findings. */
	runCurationAudit(): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/audit", { body: undefined });
	}

	/** Queues an FFmpeg decode check over the libraries; files with errors become `decode` findings. */
	runCurationDecodeCheck(body: CurationDecodeCheckBody): Promise<OperationQueuedResponse> {
		return this._post("/admin/curation/decode-check", { body });
	}

	getWorkerJob(jobId: string): Promise<WorkerJob> {
		return this._get(`/admin/jobs/${encodeURIComponent(jobId)}`);
	}

	// ─── Metadata merge and split ────────────────────────────────────────────
	previewMetadataMerge(metadataId: string, body: { sourceIds: string[] }): Promise<MetadataMergePreview> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/merge`, { body: { ...body, dryRun: true } });
	}

	/** Merges up to 20 duplicate titles into the target in one transaction. */
	mergeMetadata(metadataId: string, body: { sourceIds: string[] }): Promise<MetadataMergeResult> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/merge`, { body });
	}

	previewMetadataSplit(metadataId: string, body: MetadataSplitBody): Promise<MetadataSplitPreview> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/split`, { body: { ...body, dryRun: true } });
	}

	/** Splits one title into per-library or per-folder titles; the largest group keeps the original. */
	splitMetadata(metadataId: string, body: MetadataSplitBody): Promise<MetadataSplitResult> {
		return this._post(`/admin/metadata/${encodeURIComponent(metadataId)}/split`, { body });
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
