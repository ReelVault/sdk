import type { AdminAnalytics } from "@sdk/common/activity";
import type {
	AdminAuditOptions,
	AdminAuditPage,
	AdminAuditSummary,
	AdminCacheStats,
	AdminCreateUser,
	AdminCreateUserProfile,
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
	AdminUpdateUser,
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
import type {
	AdminDatabaseBackupWithManifest,
	AdminDatabaseRestorePreview,
	AdminDatabaseRestoreWithManifest,
} from "@sdk/common/admin-database";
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
	SeriesProgressTransferBody,
	SeriesProgressTransferPreview,
	SeriesProgressTransferResult,
} from "@sdk/common/admin-progress-transfer";
import type { AdminDownloadJobsQuery, AdminLogsQuery, AdminUsersQuery, AdminWorkerJobsQuery } from "@sdk/common/admin-queries";
import type { AdminUpdateAnnouncement, Announcement } from "@sdk/common/announcement";
import type { SuccessResponse } from "@sdk/common/api";
import type { ApiKey, ApiKeyCreated, CreateApiKeyRequest, UpdateApiKeyRequest } from "@sdk/common/api-keys";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
import type { AdminDownloadsResponse, AutoDeletePreview } from "@sdk/common/downloads";
import type { AdminFfmpegCapabilities } from "@sdk/common/ffmpeg-capabilities";
import type { MetadataProviderConfiguration } from "@sdk/common/metadata-providers";
import type {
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
	WorkerJobState,
	WorkerOperation,
	WorkerOperationJobsResponse,
	WorkerRetryResponse,
	WorkerStatusFilter,
	WorkerSummary,
	WorkerWatchdogState,
} from "@sdk/common/workers";
import { BaseResource } from "../core/base-resource";
import { HttpClient } from "../core/http-client";
import type { RequestOptions, ResourceConfig } from "../core/types";
import { AdminApiKeysClient } from "./admin/api-keys";
import { AdminDatabaseClient } from "./admin/database";
import type { AdminAuditQueryParams } from "./admin/logs";
import { AdminLogsClient } from "./admin/logs";
import { AdminPluginUploadClient, type InstallPluginArchiveOptions } from "./admin/plugin-upload";
import { AdminPluginsClient } from "./admin/plugins";
import { AdminSettingsClient } from "./admin/settings";
import { AdminSidecarsClient } from "./admin/sidecars";
import { AdminUsersClient } from "./admin/users";
import { AdminWorkersClient } from "./admin/workers";

export class AdminClient extends BaseResource {
	private readonly httpClient: HttpClient;
	private readonly settings: AdminSettingsClient;
	private readonly workers: AdminWorkersClient;
	private readonly users: AdminUsersClient;
	private readonly plugins: AdminPluginsClient;
	private readonly logs: AdminLogsClient;
	private readonly database: AdminDatabaseClient;
	private readonly apiKeys: AdminApiKeysClient;
	private readonly sidecars: AdminSidecarsClient;
	private readonly pluginUpload: AdminPluginUploadClient;

	constructor(config: ResourceConfig, http?: HttpClient) {
		super(config, http);
		this.httpClient = http ?? new HttpClient(config);
		this.settings = new AdminSettingsClient(config, this.httpClient);
		this.workers = new AdminWorkersClient(config, this.httpClient);
		this.users = new AdminUsersClient(config, this.httpClient);
		this.plugins = new AdminPluginsClient(config, this.httpClient);
		this.logs = new AdminLogsClient(config, this.httpClient);
		this.database = new AdminDatabaseClient(config, this.httpClient);
		this.apiKeys = new AdminApiKeysClient(config, this.httpClient);
		this.sidecars = new AdminSidecarsClient(config, this.httpClient);
		this.pluginUpload = new AdminPluginUploadClient(config, this.httpClient);
	}

	getRemoteAccessDiagnostics(requestOptions?: RequestOptions): Promise<RemoteAccessDiagnostics> {
		return this.settings.getRemoteAccessDiagnostics(requestOptions);
	}

	getSystemSettings(requestOptions?: RequestOptions): Promise<SystemSettingsGrouped> {
		return this.settings.getSystemSettings(requestOptions);
	}

	updateSystemSettings(body: UpdateSystemSettings, requestOptions?: RequestOptions): Promise<SystemSettingsGrouped> {
		return this.settings.updateSystemSettings(body, requestOptions);
	}

	exportSystemSettings(requestOptions?: RequestOptions): Promise<SystemSettingsExport> {
		return this.settings.exportSystemSettings(requestOptions);
	}

	previewSettingsImport(body: ImportSystemSettings, requestOptions?: RequestOptions): Promise<MaintenancePreviewResponse> {
		return this.settings.previewSettingsImport(body, requestOptions);
	}

	importSystemSettings(
		body: ImportSystemSettings & Omit<MaintenanceConfirmBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SystemSettingsGrouped> {
		return this.settings.importSystemSettings(body, requestOptions);
	}

	previewSettingsReset(body?: ResetSystemSettings, requestOptions?: RequestOptions): Promise<MaintenancePreviewResponse> {
		return this.settings.previewSettingsReset(body, requestOptions);
	}

	resetSystemSettings(
		body?: ResetSystemSettings & Omit<Partial<MaintenanceConfirmBody>, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SystemSettingsGrouped> {
		return this.settings.resetSystemSettings(body, requestOptions);
	}

	getMaintenanceStatus(operationId: string, requestOptions?: RequestOptions): Promise<MaintenanceStatus> {
		return this.settings.getMaintenanceStatus(operationId, requestOptions);
	}

	// ─── System Updates ───────────────────────────────────────────────────────
	getUpdateStatus(requestOptions?: RequestOptions): Promise<AdminUpdateStatus> {
		return this.settings.getUpdateStatus(requestOptions);
	}

	checkForUpdates(requestOptions?: RequestOptions): Promise<AdminUpdateStatus> {
		return this.settings.checkForUpdates(requestOptions);
	}

	previewUpdateInstall(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<MaintenancePreviewResponse> {
		return this.settings.previewUpdateInstall(target, options, requestOptions);
	}

	/** A server install waits while streams play (`update.blocked_active_streams`); `force` restarts anyway, ending them. */
	installUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallResponse> {
		return this.settings.installUpdate(target, options, requestOptions);
	}

	previewUpdateRollback(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<MaintenancePreviewResponse> {
		return this.settings.previewUpdateRollback(target, options, requestOptions);
	}

	/** Same stream guard as `installUpdate` for a server rollback. */
	rollbackUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallResponse> {
		return this.settings.rollbackUpdate(target, options, requestOptions);
	}

	/** Stops an install that is still downloading, verifying or extracting; refused once files are being replaced. */
	cancelUpdate(target: AdminUpdateTarget, requestOptions?: RequestOptions): Promise<AdminUpdateCancelResponse> {
		return this.settings.cancelUpdate(target, requestOptions);
	}

	getUpdateHistory(
		query?: { page?: number | undefined; limit?: number | undefined },
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateHistoryPage> {
		return this.settings.getUpdateHistory(query, requestOptions);
	}

	/** Plans the server and the web UI as one install. The returned token confirms both components. */
	previewInstallAll(
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallAllPreviewResponse> {
		return this.settings.previewInstallAll(options, requestOptions);
	}

	/** Installs both components under one confirmation. `force` restarts the server while streams play, as in `installUpdate`. */
	installAll(
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<AdminUpdateInstallAllResponse> {
		return this.settings.installAll(options, requestOptions);
	}

	// ─── Workers & Schedules ──────────────────────────────────────────────────
	getWorkers(requestOptions?: RequestOptions): Promise<WorkerSummary[]> {
		return this.workers.getWorkers(requestOptions);
	}

	runWorker(workerId: string, data?: unknown, requestOptions?: RequestOptions): Promise<RunWorkerResponse> {
		return this.workers.runWorker(workerId, data, requestOptions);
	}

	runWorkerCategory(category: WorkerCategory, requestOptions?: RequestOptions): Promise<WorkerCategoryRunResponse> {
		return this.workers.runWorkerCategory(category, requestOptions);
	}

	cancelWorker(workerId: string, requestOptions?: RequestOptions): Promise<CancelWorkerResponse> {
		return this.workers.cancelWorker(workerId, requestOptions);
	}

	cancelAllWorkers(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<CancelAllResponse> {
		return this.workers.cancelAllWorkers(options, requestOptions);
	}

	resumeWorkerOperation(operationId: string, requestOptions?: RequestOptions): Promise<ResumeWorkerOperationResponse> {
		return this.workers.resumeWorkerOperation(operationId, requestOptions);
	}

	/** Pauses or resumes a worker's scheduled runs and/or replaces its triggers; returns the resulting schedule state. */
	updateWorker(workerId: string, body: UpdateWorkerBody, requestOptions?: RequestOptions): Promise<UpdateWorkerResult> {
		return this.workers.updateWorker(workerId, body, requestOptions);
	}

	purgeWorkerHistory(options?: PurgeWorkerHistoryOptions, requestOptions?: RequestOptions): Promise<PurgeWorkerHistoryResponse> {
		return this.workers.purgeWorkerHistory(options, requestOptions);
	}

	// ─── Worker Jobs ──────────────────────────────────────────────────────────
	getWorkerJobs<F extends string = string>(
		query?: AdminWorkerJobsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<WorkerJob, F>>> {
		return this.workers.getWorkerJobs(query, requestOptions);
	}

	cancelWorkerJob(jobId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this.workers.cancelWorkerJob(jobId, requestOptions);
	}

	retryWorkerJob(jobId: string, requestOptions?: RequestOptions): Promise<WorkerRetryResponse> {
		return this.workers.retryWorkerJob(jobId, requestOptions);
	}

	getWorkerWatchdog(requestOptions?: RequestOptions): Promise<WorkerWatchdogState> {
		return this.workers.getWorkerWatchdog(requestOptions);
	}

	// ─── Worker Operations (Batches) ──────────────────────────────────────────
	getWorkerOperations(
		query?: PaginationQuery & { status?: WorkerStatusFilter | undefined },
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<WorkerOperation>> {
		return this.workers.getWorkerOperations(query, requestOptions);
	}

	getWorkerOperation(operationId: string, requestOptions?: RequestOptions): Promise<WorkerOperation> {
		return this.workers.getWorkerOperation(operationId, requestOptions);
	}

	getWorkerOperationJobs(
		operationId: string,
		query?: PaginationQuery & { status?: WorkerJobState | undefined; q?: string | undefined },
		requestOptions?: RequestOptions,
	): Promise<WorkerOperationJobsResponse> {
		return this.workers.getWorkerOperationJobs(operationId, query, requestOptions);
	}

	cancelWorkerOperation(operationId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this.workers.cancelWorkerOperation(operationId, requestOptions);
	}

	cancelAllWorkerOperations(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<CancelAllResponse> {
		return this.workers.cancelAllWorkerOperations(options, requestOptions);
	}

	// ─── Background Processes ─────────────────────────────────────────────────
	getProcesses(requestOptions?: RequestOptions): Promise<AdminProcessesResponse> {
		return this.settings.getProcesses(requestOptions);
	}

	getUsers<F extends string = string>(query?: AdminUsersQuery<F>, requestOptions?: RequestOptions): Promise<AdminUsersPage<F>> {
		return this.users.getUsers(query, requestOptions);
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	getUserSessions(
		userId: string,
		query?: { page?: number; limit?: number },
		requestOptions?: RequestOptions,
	): Promise<AdminUserSessionsPage> {
		return this.users.getUserSessions(userId, query, requestOptions);
	}

	revokeUserSession(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.users.revokeUserSession(sessionId, requestOptions);
	}

	/** Issues a single-use registration invite; the token is only in this reply. */
	createRegistrationInvite(requestOptions?: RequestOptions): Promise<RegistrationInvite> {
		return this.users.createRegistrationInvite(requestOptions);
	}

	/** The invites that can still be used, without their tokens. */
	listRegistrationInvites(requestOptions?: RequestOptions): Promise<RegistrationInvitesPage> {
		return this.users.listRegistrationInvites(requestOptions);
	}

	revokeRegistrationInvite(inviteId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.users.revokeRegistrationInvite(inviteId, requestOptions);
	}

	revokeUsersSessions(body: RevokeUsersSessions, requestOptions?: RequestOptions): Promise<RevokeUsersSessionsResult> {
		return this.users.revokeUsersSessions(body, requestOptions);
	}

	getUser(userId: string, query?: UserByIdQuery, requestOptions?: RequestOptions): Promise<UserByIdResponse> {
		return this.users.getUser(userId, query, requestOptions);
	}

	createUser(body: AdminCreateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this.users.createUser(body, requestOptions);
	}

	updateUser(userId: string, body: AdminUpdateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this.users.updateUser(userId, body, requestOptions);
	}

	setUserPassword(userId: string, body: AdminSetUserPassword, requestOptions?: RequestOptions): Promise<void> {
		return this.users.setUserPassword(userId, body, requestOptions);
	}

	deleteUser(userId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.users.deleteUser(userId, requestOptions);
	}

	getUserProfiles(userId: string, requestOptions?: RequestOptions): Promise<AdminUserProfile[]> {
		return this.users.getUserProfiles(userId, requestOptions);
	}

	// ─── Profile policies ────────────────────────────────────────────────────
	listProfilePolicies(requestOptions?: RequestOptions): Promise<ProfilePolicy[]> {
		return this.users.listProfilePolicies(requestOptions);
	}

	createProfilePolicy(body: CreateProfilePolicy, requestOptions?: RequestOptions): Promise<ProfilePolicy> {
		return this.users.createProfilePolicy(body, requestOptions);
	}

	updateProfilePolicy(id: string, body: UpdateProfilePolicy, requestOptions?: RequestOptions): Promise<ProfilePolicy> {
		return this.users.updateProfilePolicy(id, body, requestOptions);
	}

	/** Profiles that used the policy become unrestricted. */
	deleteProfilePolicy(id: string, requestOptions?: RequestOptions): Promise<DeleteProfilePolicyResponse> {
		return this.users.deleteProfilePolicy(id, requestOptions);
	}

	/** Every rule a policy can set, from core and enabled plugins; render the policy editor from these. */
	getProfilePolicyRules(requestOptions?: RequestOptions): Promise<ProfilePolicyRuleDefinition[]> {
		return this.users.getProfilePolicyRules(requestOptions);
	}

	getProfilePolicyTemplates(requestOptions?: RequestOptions): Promise<ProfilePolicyTemplate[]> {
		return this.users.getProfilePolicyTemplates(requestOptions);
	}

	getContentRatings(requestOptions?: RequestOptions): Promise<ContentRatingCatalog> {
		return this.users.getContentRatings(requestOptions);
	}

	createUserProfile(userId: string, body: AdminCreateUserProfile, requestOptions?: RequestOptions): Promise<AdminUserProfile> {
		return this.users.createUserProfile(userId, body, requestOptions);
	}

	updateUserProfile(
		userId: string,
		profileId: string,
		body: AdminUpdateUserProfile,
		requestOptions?: RequestOptions,
	): Promise<AdminUserProfile> {
		return this.users.updateUserProfile(userId, profileId, body, requestOptions);
	}

	deleteUserProfile(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.users.deleteUserProfile(userId, profileId, requestOptions);
	}

	getUserProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this.users.getUserProfilePreferences(userId, profileId, requestOptions);
	}

	updateUserProfilePreferences(
		userId: string,
		profileId: string,
		body: UpdateProfilePreferences,
		requestOptions?: RequestOptions,
	): Promise<ProfilePreferences> {
		return this.users.updateUserProfilePreferences(userId, profileId, body, requestOptions);
	}

	resetUserProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this.users.resetUserProfilePreferences(userId, profileId, requestOptions);
	}

	getMetadataProviderConfigurations(requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this.settings.getMetadataProviderConfigurations(requestOptions);
	}

	updateMetadataProviderConfiguration(
		providerId: string,
		body: { priority?: number; enabled?: boolean },
		requestOptions?: RequestOptions,
	): Promise<MetadataProviderConfiguration> {
		return this.settings.updateMetadataProviderConfiguration(providerId, body, requestOptions);
	}

	/** Persists provider priority order (first = highest priority). */
	reorderMetadataProviderConfigurations(providerIds: string[], requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this.settings.reorderMetadataProviderConfigurations(providerIds, requestOptions);
	}

	getStats(requestOptions?: RequestOptions): Promise<AdminStats> {
		return this.settings.getStats(requestOptions);
	}

	getCacheStats(requestOptions?: RequestOptions): Promise<AdminCacheStats> {
		return this.settings.getCacheStats(requestOptions);
	}

	/** Previews or deletes the optimized image copies; the originals stay. Dry run is the default. */
	purgeImageCache(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<ImageCachePurgeResult> {
		return this.settings.purgeImageCache(options, requestOptions);
	}

	getAnalytics(days?: number, requestOptions?: RequestOptions): Promise<AdminAnalytics> {
		return this.settings.getAnalytics(days, requestOptions);
	}

	/**
	 * Link to a session's log archive (ZIP). The URL carries no credentials; the browser opens it
	 * with the session cookie, as it does for the log bundle, and a native caller must attach
	 * the `Cookie` (or `Authorization`) header itself.
	 */
	getLiveSessionLogUrl(sessionId: string): string {
		return this.users.getLiveSessionLogUrl(sessionId);
	}

	/** The most recently ended playback sessions, newest first; `limit` caps how many come back. */
	getEndedLiveSessions(options: { limit?: number } = {}, requestOptions?: RequestOptions): Promise<AdminEndedLiveSessionsResponse> {
		return this.users.getEndedLiveSessions(options, requestOptions);
	}

	getLiveActivity(requestOptions?: RequestOptions): Promise<AdminLiveActivityResponse> {
		return this.users.getLiveActivity(requestOptions);
	}

	terminateLiveStreams(body: BulkTerminateSessions, requestOptions?: RequestOptions): Promise<BulkTerminateSessionsResult> {
		return this.users.terminateLiveStreams(body, requestOptions);
	}

	terminateLiveStream(sessionId: string, reason?: string, requestOptions?: RequestOptions): Promise<void> {
		return this.users.terminateLiveStream(sessionId, reason, requestOptions);
	}

	getResources(query?: { hours?: number | undefined }, requestOptions?: RequestOptions): Promise<AdminResourcesResponse> {
		return this.settings.getResources(query, requestOptions);
	}

	getFfmpegCapabilities(requestOptions?: RequestOptions): Promise<AdminFfmpegCapabilities> {
		return this.settings.getFfmpegCapabilities(requestOptions);
	}

	refreshFfmpegCapabilities(requestOptions?: RequestOptions): Promise<AdminFfmpegCapabilities> {
		return this.settings.refreshFfmpegCapabilities(requestOptions);
	}

	getPluginConfig(pluginId: string, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this.plugins.getPluginConfig(pluginId, requestOptions);
	}

	updatePluginConfig(pluginId: string, body: Record<string, unknown>, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this.plugins.updatePluginConfig(pluginId, body, requestOptions);
	}

	setPluginsEnabled(body: PluginBulkStateBody, requestOptions?: RequestOptions): Promise<PluginBulkStateResult> {
		return this.plugins.setPluginsEnabled(body, requestOptions);
	}

	setPluginPinned(pluginId: string, pinned: boolean, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this.plugins.setPluginPinned(pluginId, pinned, requestOptions);
	}

	setPluginCsp(pluginId: string, enabled: boolean, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this.plugins.setPluginCsp(pluginId, enabled, requestOptions);
	}

	resetPluginConfig(pluginId: string, body: ResetPluginConfigBody = {}, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this.plugins.resetPluginConfig(pluginId, body, requestOptions);
	}

	exportPluginConfig(pluginId: string, requestOptions?: RequestOptions): Promise<PluginConfigExport> {
		return this.plugins.exportPluginConfig(pluginId, requestOptions);
	}

	importPluginConfig(pluginId: string, body: PluginConfigExport, requestOptions?: RequestOptions): Promise<PluginConfigDetails> {
		return this.plugins.importPluginConfig(pluginId, body, requestOptions);
	}

	getLogFiles(requestOptions?: RequestOptions): Promise<AdminLogFileInfo[]> {
		return this.logs.getLogFiles(requestOptions);
	}

	getLogs<F extends string = string>(query?: AdminLogsQuery<F>, requestOptions?: RequestOptions): Promise<AdminLogsPage<F>> {
		return this.logs.getLogs(query, requestOptions);
	}

	getAuditSummary(
		query?: {
			action?: "create" | "update" | "delete" | undefined;
			resourceType?: string | undefined;
			actorUserId?: string | undefined;
			ipAddress?: string | undefined;
			requestId?: string | undefined;
			q?: string | undefined;
			from?: string | undefined;
			to?: string | undefined;
			limit?: number | undefined;
		},
		requestOptions?: RequestOptions,
	): Promise<AdminAuditSummary> {
		return this.logs.getAuditSummary(query, requestOptions);
	}

	getAudit<F extends string = string>(query?: AdminAuditQueryParams<F>, requestOptions?: RequestOptions): Promise<AdminAuditPage<F>> {
		return this.logs.getAudit(query, requestOptions);
	}

	getAuditOptions(requestOptions?: RequestOptions): Promise<AdminAuditOptions> {
		return this.logs.getAuditOptions(requestOptions);
	}

	deleteLogFile(fileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.logs.deleteLogFile(fileId, requestOptions);
	}

	/** With `dryRun` the call only counts the log files that would be removed. */
	cleanupLogs(
		retentionDays?: number,
		options: { dryRun?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<LogCleanupResult> {
		return this.logs.cleanupLogs(retentionDays, options, requestOptions);
	}

	// ─── Trickplay ────────────────────────────────────────────────────────────
	/** Removes the core trickplay previews of one media file. */
	deleteTrickplay(mediaFileId: string, requestOptions?: RequestOptions): Promise<TrickplayDeleteResult> {
		return this.sidecars.deleteTrickplay(mediaFileId, requestOptions);
	}

	/** Removes the core trickplay previews of up to 500 media files at once. */
	deleteTrickplayMany(
		mediaFileIds: string[],
		options: { dryRun?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<TrickplayDeleteResult> {
		return this.sidecars.deleteTrickplayMany(mediaFileIds, options, requestOptions);
	}

	/** Artifact rows per owner (core or plugin) and kind. */
	getArtifactStats(requestOptions?: RequestOptions): Promise<PluginArtifactStats> {
		return this.sidecars.getArtifactStats(requestOptions);
	}

	getTrickplayStats(requestOptions?: RequestOptions): Promise<TrickplayStats> {
		return this.sidecars.getTrickplayStats(requestOptions);
	}

	/** Where generated derivatives live and which old directories are unreachable. */
	getDerivativesSummary(requestOptions?: RequestOptions): Promise<DerivativesSummary> {
		return this.sidecars.getDerivativesSummary(requestOptions);
	}

	migrateTrickplayStorage(
		body: TrickplayStorageMigrationRequest,
		requestOptions?: RequestOptions,
	): Promise<TrickplayStorageMigrationResult> {
		return this.sidecars.migrateTrickplayStorage(body, requestOptions);
	}

	deleteOrphanTrickplayStorage(body: TrickplayOrphanDeleteRequest, requestOptions?: RequestOptions): Promise<TrickplayOrphanDeleteResult> {
		return this.sidecars.deleteOrphanTrickplayStorage(body, requestOptions);
	}

	regenerateTrickplay(body: TrickplayRegenerateRequest, requestOptions?: RequestOptions): Promise<TrickplayRegenerationQueued> {
		return this.sidecars.regenerateTrickplay(body, requestOptions);
	}

	getTrickplayRegenerationReport(operationId: string, requestOptions?: RequestOptions): Promise<TrickplayRegenerationReport> {
		return this.sidecars.getTrickplayRegenerationReport(operationId, requestOptions);
	}

	generateAllTrickplay(requestOptions?: RequestOptions): Promise<EnqueuedCountResponse> {
		return this.sidecars.generateAllTrickplay(requestOptions);
	}

	/** The server queues the sweep and answers with the queued operation (202). */
	deleteOrphanMetadata(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this.sidecars.deleteOrphanMetadata(requestOptions);
	}

	refreshMetadata(metadataId?: string, metadataIds?: string[], requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this.sidecars.refreshMetadata(metadataId, metadataIds, requestOptions);
	}

	browseFilesystem(path?: string, requestOptions?: RequestOptions): Promise<AdminFilesystemBrowse> {
		return this.settings.browseFilesystem(path, requestOptions);
	}

	getDatabaseBackups(requestOptions?: RequestOptions): Promise<AdminDatabaseBackupWithManifest[]> {
		return this.database.getDatabaseBackups(requestOptions);
	}

	createDatabaseBackup(requestOptions?: RequestOptions): Promise<AdminDatabaseBackupWithManifest> {
		return this.database.createDatabaseBackup(requestOptions);
	}

	/** Stores an uploaded SQLite backup; the server refuses it unless backup upload is turned on in system settings. */
	uploadDatabaseBackup(file: Blob, requestOptions?: RequestOptions): Promise<AdminDatabaseBackupWithManifest> {
		return this.database.uploadDatabaseBackup(file, requestOptions);
	}

	getNotificationWebhook(requestOptions?: RequestOptions): Promise<NotificationWebhook> {
		return this.settings.getNotificationWebhook(requestOptions);
	}

	updateNotificationWebhook(body: UpdateNotificationWebhookBody, requestOptions?: RequestOptions): Promise<NotificationWebhook> {
		return this.settings.updateNotificationWebhook(body, requestOptions);
	}

	/** Runs SQLite's quick consistency check on the live database. */
	getDatabaseIntegrity(requestOptions?: RequestOptions): Promise<DatabaseIntegrity> {
		return this.database.getDatabaseIntegrity(requestOptions);
	}

	/** Lists the migrations this server ships and how many the database has applied. */
	getDatabaseMigrations(requestOptions?: RequestOptions): Promise<DatabaseMigrationStatus> {
		return this.database.getDatabaseMigrations(requestOptions);
	}

	/** Refreshes SQLite's planner statistics (`PRAGMA optimize`). */
	optimizeDatabase(requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this.database.optimizeDatabase(requestOptions);
	}

	deleteDatabaseBackup(fileName: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this.database.deleteDatabaseBackup(fileName, requestOptions);
	}

	restoreDatabase(
		fileName: string,
		options: {
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
			confirmToken?: string | undefined;
		} = {},
		requestOptions?: RequestOptions,
	): Promise<AdminDatabaseRestoreWithManifest> {
		return this.database.restoreDatabase(fileName, options, requestOptions);
	}

	getApiKeys(requestOptions?: RequestOptions): Promise<ApiKey[]> {
		return this.apiKeys.getApiKeys(requestOptions);
	}

	createApiKey(body: CreateApiKeyRequest, requestOptions?: RequestOptions): Promise<ApiKeyCreated> {
		return this.apiKeys.createApiKey(body, requestOptions);
	}

	updateApiKey(id: string, body: UpdateApiKeyRequest, requestOptions?: RequestOptions): Promise<ApiKey> {
		return this.apiKeys.updateApiKey(id, body, requestOptions);
	}

	rotateApiKey(id: string, requestOptions?: RequestOptions): Promise<ApiKeyCreated> {
		return this.apiKeys.rotateApiKey(id, requestOptions);
	}

	revokeApiKey(id: string, requestOptions?: RequestOptions): Promise<void> {
		return this.apiKeys.revokeApiKey(id, requestOptions);
	}

	/** Declared vs runtime contributions and live quota use for one plugin. */
	getPluginContributions(pluginId: string, requestOptions?: RequestOptions): Promise<PluginContributionsView> {
		return this.plugins.getPluginContributions(pluginId, requestOptions);
	}

	getPlugins(requestOptions?: RequestOptions): Promise<PluginAdminStatus[]> {
		return this.plugins.getPlugins(requestOptions);
	}

	reloadPlugins(requestOptions?: RequestOptions): Promise<PluginAdminStatus[]> {
		return this.plugins.reloadPlugins(requestOptions);
	}

	enablePlugin(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this.plugins.enablePlugin(pluginId, requestOptions);
	}

	disablePlugin(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this.plugins.disablePlugin(pluginId, requestOptions);
	}

	/** The manifest declarations, stored consent and the server's approve/revoke decisions. */
	getPluginGrant(pluginId: string, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this.plugins.getPluginGrant(pluginId, requestOptions);
	}

	/** Omitting `capabilities` grants every declared capability. */
	approvePluginGrant(pluginId: string, body: ApprovePluginGrantBody = {}, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this.plugins.approvePluginGrant(pluginId, body, requestOptions);
	}

	revokePluginGrant(pluginId: string, requestOptions?: RequestOptions): Promise<PluginGrantView> {
		return this.plugins.revokePluginGrant(pluginId, requestOptions);
	}

	/**
	 * In-memory failure-isolation counters since boot (never persisted). A
	 * `pluginId` narrows the snapshot to one plugin.
	 */
	getPluginOperationStats(pluginId?: string, requestOptions?: RequestOptions): Promise<PluginOperationStatsView> {
		return this.plugins.getPluginOperationStats(pluginId, requestOptions);
	}

	/** Clears one operation's circuit, or every circuit of the plugin when `operation` is omitted. */
	resetPluginOperationCircuits(
		pluginId: string,
		body: ResetPluginOperationBody = {},
		requestOptions?: RequestOptions,
	): Promise<PluginOperationStatsView> {
		return this.plugins.resetPluginOperationCircuits(pluginId, body, requestOptions);
	}

	getPluginUiSettings(pluginId: string, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this.plugins.getPluginUiSettings(pluginId, requestOptions);
	}

	updatePluginUiSettings(pluginId: string, body: UpdatePluginUiSettingsBody, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this.plugins.updatePluginUiSettings(pluginId, body, requestOptions);
	}

	/** Clears every switch so the plugin's whole UI is visible again. */
	resetPluginUiSettings(pluginId: string, requestOptions?: RequestOptions): Promise<PluginUiSettings> {
		return this.plugins.resetPluginUiSettings(pluginId, requestOptions);
	}

	reloadPlugin(pluginId: string, requestOptions?: RequestOptions): Promise<PluginAdminStatus> {
		return this.plugins.reloadPlugin(pluginId, requestOptions);
	}

	// ─── Plugin catalog ───────────────────────────────────────────────────────
	getPluginRepositories(requestOptions?: RequestOptions): Promise<PluginRepository[]> {
		return this.plugins.getPluginRepositories(requestOptions);
	}

	createPluginRepository(body: { name: string; url: string; token?: string }, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this.plugins.createPluginRepository(body, requestOptions);
	}

	updatePluginRepository(
		repositoryId: string,
		body: UpdatePluginRepositoryBody,
		requestOptions?: RequestOptions,
	): Promise<PluginRepository> {
		return this.plugins.updatePluginRepository(repositoryId, body, requestOptions);
	}

	deletePluginRepository(repositoryId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.plugins.deletePluginRepository(repositoryId, requestOptions);
	}

	refreshPluginRepository(repositoryId: string, requestOptions?: RequestOptions): Promise<PluginRepository> {
		return this.plugins.refreshPluginRepository(repositoryId, requestOptions);
	}

	getPluginCatalog(requestOptions?: RequestOptions): Promise<PluginCatalogResult> {
		return this.plugins.getPluginCatalog(requestOptions);
	}

	installCatalogPlugin(body: InstallCatalogPluginBody, requestOptions?: RequestOptions): Promise<InstallCatalogPluginResponse> {
		return this.plugins.installCatalogPlugin(body, requestOptions);
	}

	/** Dry run of an archive install: reports what would change, installs nothing. */
	validatePluginArchive(file: File, requestOptions?: RequestOptions): Promise<PluginValidationResult> {
		return this.plugins.validatePluginArchive(file, requestOptions);
	}

	/**
	 * Installs (or upgrades) a plugin from a locally uploaded `.zip` / `.tar` /
	 * `.tar.gz` archive. Uses XMLHttpRequest rather than fetch because fetch
	 * exposes no upload-progress events; `onProgress` reports byte counts while
	 * the request body is being sent. Failures use the same structured errors
	 * as every other client request. Like every other request it carries the
	 * client's merged headers and request interceptors, refreshes once after a
	 * 401, and honors `options.signal`/`options.timeoutMs`; response
	 * interceptors do not run on this path.
	 */
	installPluginArchive(
		file: File,
		onProgress?: (uploadedBytes: number, totalBytes: number) => void,
		options?: InstallPluginArchiveOptions,
	): Promise<InstallCatalogPluginResponse> {
		return this.pluginUpload.installPluginArchive(file, onProgress, options);
	}

	uninstallPlugin(
		pluginId: string,
		options: { dryRun?: boolean; confirm?: string } = {},
		requestOptions?: RequestOptions,
	): Promise<UninstallPluginResult> {
		return this.plugins.uninstallPlugin(pluginId, options, requestOptions);
	}

	getDownloadJobs<F extends string = string>(
		query?: AdminDownloadJobsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<AdminDownloadsResponse<F>> {
		return this.workers.getDownloadJobs(query, requestOptions);
	}

	deleteDownloadJob(jobId: string, requestOptions?: RequestOptions): Promise<void> {
		return this.workers.deleteDownloadJob(jobId, requestOptions);
	}

	// ─── Announcement ─────────────────────────────────────────────────────────
	getAnnouncement(requestOptions?: RequestOptions): Promise<Announcement | null> {
		return this.settings.getAnnouncement(requestOptions);
	}

	/** Creates the banner when none exists and patches only the supplied fields otherwise; `link: null` clears the call to action. */
	updateAnnouncement(body: AdminUpdateAnnouncement, requestOptions?: RequestOptions): Promise<Announcement> {
		return this.settings.updateAnnouncement(body, requestOptions);
	}

	deleteAnnouncement(requestOptions?: RequestOptions): Promise<void> {
		return this.settings.deleteAnnouncement(requestOptions);
	}

	// ─── Audit, dashboard and reports ────────────────────────────────────────
	/** Downloads the matching audit entries as CSV or JSON Lines; the raw response keeps the attachment headers. */
	exportAudit(query?: AdminAuditExportQuery, requestOptions?: RequestOptions): Promise<Response> {
		return this.logs.exportAudit(query, requestOptions);
	}

	getDiagnostics(requestOptions?: RequestOptions): Promise<Response> {
		return this.logs.getDiagnostics(requestOptions);
	}

	getPreMajorChecklist(requestOptions?: RequestOptions): Promise<PreMajorChecklist> {
		return this.settings.getPreMajorChecklist(requestOptions);
	}

	exportResources(
		query?: { hours?: number | undefined; format?: "csv" | "json" | undefined },
		requestOptions?: RequestOptions,
	): Promise<Response> {
		return this.logs.exportResources(query, requestOptions);
	}

	// ─── Offsite backups ──────────────────────────────────────────────────────
	/** Targets are configured via the `system.database.backupTargets` system setting; this lists them with their last run status. */
	getBackupTargets(requestOptions?: RequestOptions): Promise<BackupTargetView[]> {
		return this.database.getBackupTargets(requestOptions);
	}

	testBackupTarget(id: string, requestOptions?: RequestOptions): Promise<BackupTargetResult> {
		return this.database.testBackupTarget(id, requestOptions);
	}

	runBackupTarget(id: string, requestOptions?: RequestOptions): Promise<BackupTargetResult> {
		return this.database.runBackupTarget(id, requestOptions);
	}

	/** Downloads a stored SQLite backup; `X-Backup-Manifest-Status` reports its manifest state. */
	downloadDatabaseBackup(fileName: string, requestOptions?: RequestOptions): Promise<Response> {
		return this.database.downloadDatabaseBackup(fileName, requestOptions);
	}

	/** Read-only validation of a restore: row counts, migrations, streams, disk space and the path remap plan. */
	previewDatabaseRestore(
		body: {
			fileName: string;
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
		},
		requestOptions?: RequestOptions,
	): Promise<AdminDatabaseRestorePreview & MaintenancePreviewResponse> {
		return this.database.previewDatabaseRestore(body, requestOptions);
	}

	getDownloadsAutoDeletePreview(requestOptions?: RequestOptions): Promise<AutoDeletePreview> {
		return this.workers.getDownloadsAutoDeletePreview(requestOptions);
	}

	// ─── Logs and live sessions ───────────────────────────────────────────────
	/** Downloads the FFmpeg log archive of a live or recently ended session. */
	getLiveSessionLog(sessionId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this.logs.getLiveSessionLog(sessionId, requestOptions);
	}

	getLogsBundle(requestOptions?: RequestOptions): Promise<Response> {
		return this.logs.getLogsBundle(requestOptions);
	}

	downloadLog(fileId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this.logs.downloadLog(fileId, requestOptions);
	}

	// ─── Plugins ──────────────────────────────────────────────────────────────
	/** Uploads a plugin archive using fetch; use `installPluginArchive` for upload-progress events. */
	installPluginUpload(file: Blob, requestOptions?: RequestOptions): Promise<InstallCatalogPluginResponse> {
		return this.plugins.installPluginUpload(file, requestOptions);
	}

	getPlugin(pluginId: string, query?: PluginByIdQuery, requestOptions?: RequestOptions): Promise<PluginByIdResponse> {
		return this.plugins.getPlugin(pluginId, query, requestOptions);
	}

	// ─── Sidecars ─────────────────────────────────────────────────────────────
	getOrphanSidecars(query?: OrphanSidecarsQuery, requestOptions?: RequestOptions): Promise<PaginatedResponse<OrphanSidecar>> {
		return this.sidecars.getOrphanSidecars(query, requestOptions);
	}

	deleteOrphanSidecars(
		body: {
			libraryId: string;
			paths: string[];
			confirm?: boolean | undefined;
		},
		requestOptions?: RequestOptions,
	): Promise<DeletedOrphanSidecarsResponse> {
		return this.sidecars.deleteOrphanSidecars(body, requestOptions);
	}

	moveOrphanSidecars(
		body: { libraryId: string; paths: string[]; targetFolder: string },
		requestOptions?: RequestOptions,
	): Promise<MovedOrphanSidecarsResponse> {
		return this.sidecars.moveOrphanSidecars(body, requestOptions);
	}

	exportOrphanSidecars(query?: OrphanSidecarsQuery & { format?: string | undefined }, requestOptions?: RequestOptions): Promise<Response> {
		return this.sidecars.exportOrphanSidecars(query, requestOptions);
	}

	rebuildSidecars(body: Omit<SidecarRebuildBody, "dryRun">, requestOptions?: RequestOptions): Promise<SidecarRebuildResult> {
		return this.sidecars.rebuildSidecars(body, requestOptions);
	}

	previewSidecarRebuild(body: SidecarRebuildBody, requestOptions?: RequestOptions): Promise<SidecarRebuildPreview> {
		return this.sidecars.previewSidecarRebuild(body, requestOptions);
	}

	saveSidecars(
		body: { metadataId: string; noOverwrite?: boolean | undefined },
		requestOptions?: RequestOptions,
	): Promise<SidecarRebuildResult> {
		return this.sidecars.saveSidecars(body, requestOptions);
	}

	// ─── Trickplay, transfers, curation and worker jobs ──────────────────────
	generateTrickplay(mediaFileId: string, requestOptions?: RequestOptions): Promise<GenerateTrickplayResponse> {
		return this.sidecars.generateTrickplay(mediaFileId, requestOptions);
	}

	previewProgressTransfer(
		userId: string,
		body: SeriesProgressTransferBody,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferPreview> {
		return this.users.previewProgressTransfer(userId, body, requestOptions);
	}

	transferProgress(
		userId: string,
		body: Omit<SeriesProgressTransferBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferResult> {
		return this.users.transferProgress(userId, body, requestOptions);
	}

	getCurationFindings(query?: CurationFindingsQuery, requestOptions?: RequestOptions): Promise<PaginatedResponse<CurationFinding>> {
		return this.sidecars.getCurationFindings(query, requestOptions);
	}

	matchCurationFindings(body: CurationMatchBody, requestOptions?: RequestOptions): Promise<CurationMatchResult> {
		return this.sidecars.matchCurationFindings(body, requestOptions);
	}

	blockCurationPaths(body: CurationBlockBody, requestOptions?: RequestOptions): Promise<CurationBlockResult> {
		return this.sidecars.blockCurationPaths(body, requestOptions);
	}

	importCurationFinding(body: CurationImportBody, requestOptions?: RequestOptions): Promise<CurationImportResult> {
		return this.sidecars.importCurationFinding(body, requestOptions);
	}

	/** Ignores findings of one source until they are restored (`ignored: false`). */
	ignoreCurationFindings(body: CurationIgnoreBody, requestOptions?: RequestOptions): Promise<CurationIgnoreResult> {
		return this.sidecars.ignoreCurationFindings(body, requestOptions);
	}

	/** Searches the providers for the title parsed from a scan finding's file name; runs only when called. */
	getCurationCandidates(query: CurationCandidatesQuery, requestOptions?: RequestOptions): Promise<CurationCandidatesResponse> {
		return this.sidecars.getCurationCandidates(query, requestOptions);
	}

	/** Queues the metadata match audit over the whole catalog; suspect files become `audit` findings. */
	runCurationAudit(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this.sidecars.runCurationAudit(requestOptions);
	}

	/** Queues an FFmpeg decode check over the libraries; files with errors become `decode` findings. */
	runCurationDecodeCheck(body: CurationDecodeCheckBody, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this.sidecars.runCurationDecodeCheck(body, requestOptions);
	}

	getWorkerJob(jobId: string, requestOptions?: RequestOptions): Promise<WorkerJob> {
		return this.workers.getWorkerJob(jobId, requestOptions);
	}

	// ─── Metadata merge and split ────────────────────────────────────────────
	previewMetadataMerge(metadataId: string, body: { sourceIds: string[] }, requestOptions?: RequestOptions): Promise<MetadataMergePreview> {
		return this.sidecars.previewMetadataMerge(metadataId, body, requestOptions);
	}

	/** Merges up to 20 duplicate titles into the target in one transaction. */
	mergeMetadata(metadataId: string, body: { sourceIds: string[] }, requestOptions?: RequestOptions): Promise<MetadataMergeResult> {
		return this.sidecars.mergeMetadata(metadataId, body, requestOptions);
	}

	previewMetadataSplit(metadataId: string, body: MetadataSplitBody, requestOptions?: RequestOptions): Promise<MetadataSplitPreview> {
		return this.sidecars.previewMetadataSplit(metadataId, body, requestOptions);
	}

	/** Splits one title into per-library or per-folder titles; the largest group keeps the original. */
	splitMetadata(
		metadataId: string,
		body: Omit<MetadataSplitBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<MetadataSplitResult> {
		return this.sidecars.splitMetadata(metadataId, body, requestOptions);
	}
}
