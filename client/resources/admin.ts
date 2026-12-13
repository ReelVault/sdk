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
import type { ResourceConfig } from "../core/types";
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

	getRemoteAccessDiagnostics(): Promise<RemoteAccessDiagnostics> {
		return this.settings.getRemoteAccessDiagnostics();
	}

	getSystemSettings(): Promise<SystemSettingsGrouped> {
		return this.settings.getSystemSettings();
	}

	updateSystemSettings(body: UpdateSystemSettings): Promise<SystemSettingsGrouped> {
		return this.settings.updateSystemSettings(body);
	}

	exportSystemSettings(): Promise<SystemSettingsExport> {
		return this.settings.exportSystemSettings();
	}

	previewSettingsImport(body: ImportSystemSettings): Promise<MaintenancePreviewResponse> {
		return this.settings.previewSettingsImport(body);
	}

	importSystemSettings(body: ImportSystemSettings & MaintenanceConfirmBody): Promise<SystemSettingsGrouped> {
		return this.settings.importSystemSettings(body);
	}

	previewSettingsReset(body?: ResetSystemSettings): Promise<MaintenancePreviewResponse> {
		return this.settings.previewSettingsReset(body);
	}

	resetSystemSettings(body?: ResetSystemSettings & Partial<MaintenanceConfirmBody>): Promise<SystemSettingsGrouped> {
		return this.settings.resetSystemSettings(body);
	}

	getMaintenanceStatus(operationId: string): Promise<MaintenanceStatus> {
		return this.settings.getMaintenanceStatus(operationId);
	}

	// ─── System Updates ───────────────────────────────────────────────────────
	getUpdateStatus(): Promise<AdminUpdateStatus> {
		return this.settings.getUpdateStatus();
	}

	checkForUpdates(): Promise<AdminUpdateStatus> {
		return this.settings.checkForUpdates();
	}

	previewUpdateInstall(target: AdminUpdateTarget, options: { force?: boolean | undefined } = {}): Promise<MaintenancePreviewResponse> {
		return this.settings.previewUpdateInstall(target, options);
	}

	/** A server install waits while streams play (`update.blocked_active_streams`); `force` restarts anyway, ending them. */
	installUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
	): Promise<AdminUpdateInstallResponse> {
		return this.settings.installUpdate(target, options);
	}

	previewUpdateRollback(target: AdminUpdateTarget, options: { force?: boolean | undefined } = {}): Promise<MaintenancePreviewResponse> {
		return this.settings.previewUpdateRollback(target, options);
	}

	/** Same stream guard as `installUpdate` for a server rollback. */
	rollbackUpdate(
		target: AdminUpdateTarget,
		options: { force?: boolean | undefined; confirmToken?: string | undefined } = {},
	): Promise<AdminUpdateInstallResponse> {
		return this.settings.rollbackUpdate(target, options);
	}

	/** Stops an install that is still downloading, verifying or extracting; refused once files are being replaced. */
	cancelUpdate(target: AdminUpdateTarget): Promise<AdminUpdateCancelResponse> {
		return this.settings.cancelUpdate(target);
	}

	getUpdateHistory(query?: { page?: number | undefined; limit?: number | undefined }): Promise<AdminUpdateHistoryPage> {
		return this.settings.getUpdateHistory(query);
	}

	/** Plans the server and the web UI as one install. The returned token confirms both components. */
	previewInstallAll(options: { force?: boolean | undefined } = {}): Promise<AdminUpdateInstallAllPreviewResponse> {
		return this.settings.previewInstallAll(options);
	}

	/** Installs both components under one confirmation. `force` restarts the server while streams play, as in `installUpdate`. */
	installAll(options: { force?: boolean | undefined; confirmToken?: string | undefined } = {}): Promise<AdminUpdateInstallAllResponse> {
		return this.settings.installAll(options);
	}

	// ─── Workers & Schedules ──────────────────────────────────────────────────
	getWorkers(): Promise<WorkerSummary[]> {
		return this.workers.getWorkers();
	}

	runWorker(workerId: string, data?: unknown): Promise<RunWorkerResponse> {
		return this.workers.runWorker(workerId, data);
	}

	runWorkerCategory(category: WorkerCategory): Promise<WorkerCategoryRunResponse> {
		return this.workers.runWorkerCategory(category);
	}

	cancelWorker(workerId: string): Promise<CancelWorkerResponse> {
		return this.workers.cancelWorker(workerId);
	}

	cancelAllWorkers(options: { dryRun?: boolean } = {}): Promise<CancelAllResponse> {
		return this.workers.cancelAllWorkers(options);
	}

	resumeWorkerOperation(operationId: string): Promise<ResumeWorkerOperationResponse> {
		return this.workers.resumeWorkerOperation(operationId);
	}

	/** Pauses or resumes a worker's scheduled runs and/or replaces its triggers; returns the resulting schedule state. */
	updateWorker(workerId: string, body: UpdateWorkerBody): Promise<UpdateWorkerResult> {
		return this.workers.updateWorker(workerId, body);
	}

	purgeWorkerHistory(options?: PurgeWorkerHistoryOptions): Promise<PurgeWorkerHistoryResponse> {
		return this.workers.purgeWorkerHistory(options);
	}

	// ─── Worker Jobs ──────────────────────────────────────────────────────────
	getWorkerJobs(query?: AdminWorkerJobsQuery): Promise<PaginatedResponse<WorkerJob>> {
		return this.workers.getWorkerJobs(query);
	}

	cancelWorkerJob(jobId: string): Promise<SuccessResponse> {
		return this.workers.cancelWorkerJob(jobId);
	}

	retryWorkerJob(jobId: string): Promise<WorkerRetryResponse> {
		return this.workers.retryWorkerJob(jobId);
	}

	getWorkerWatchdog(): Promise<WorkerWatchdogState> {
		return this.workers.getWorkerWatchdog();
	}

	// ─── Worker Operations (Batches) ──────────────────────────────────────────
	getWorkerOperations(query?: PaginationQuery & { status?: WorkerStatusFilter | undefined }): Promise<PaginatedResponse<WorkerOperation>> {
		return this.workers.getWorkerOperations(query);
	}

	getWorkerOperation(operationId: string): Promise<WorkerOperation> {
		return this.workers.getWorkerOperation(operationId);
	}

	getWorkerOperationJobs(
		operationId: string,
		query?: PaginationQuery & { status?: WorkerJobState | undefined; q?: string | undefined },
	): Promise<WorkerOperationJobsResponse> {
		return this.workers.getWorkerOperationJobs(operationId, query);
	}

	cancelWorkerOperation(operationId: string): Promise<SuccessResponse> {
		return this.workers.cancelWorkerOperation(operationId);
	}

	cancelAllWorkerOperations(options: { dryRun?: boolean } = {}): Promise<CancelAllResponse> {
		return this.workers.cancelAllWorkerOperations(options);
	}

	// ─── Background Processes ─────────────────────────────────────────────────
	getProcesses(): Promise<AdminProcessesResponse> {
		return this.settings.getProcesses();
	}

	getUsers(query?: AdminUsersQuery): Promise<AdminUsersPage> {
		return this.users.getUsers(query);
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	getUserSessions(userId: string, query?: { page?: number; limit?: number }): Promise<AdminUserSessionsPage> {
		return this.users.getUserSessions(userId, query);
	}

	revokeUserSession(sessionId: string): Promise<void> {
		return this.users.revokeUserSession(sessionId);
	}

	/** Issues a single-use registration invite; the token is only in this reply. */
	createRegistrationInvite(): Promise<RegistrationInvite> {
		return this.users.createRegistrationInvite();
	}

	/** The invites that can still be used, without their tokens. */
	listRegistrationInvites(): Promise<RegistrationInvitesPage> {
		return this.users.listRegistrationInvites();
	}

	revokeRegistrationInvite(inviteId: string): Promise<void> {
		return this.users.revokeRegistrationInvite(inviteId);
	}

	revokeUsersSessions(body: RevokeUsersSessions): Promise<RevokeUsersSessionsResult> {
		return this.users.revokeUsersSessions(body);
	}

	getUser<F extends string>(userId: string, query?: UserByIdQuery<F>): Promise<SelectFields<UserByIdResponse, F>> {
		return this.users.getUser(userId, query);
	}

	createUser(body: AdminCreateUser): Promise<AdminUser> {
		return this.users.createUser(body);
	}

	updateUser(userId: string, body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null }): Promise<AdminUser> {
		return this.users.updateUser(userId, body);
	}

	setUserPassword(userId: string, body: AdminSetUserPassword): Promise<void> {
		return this.users.setUserPassword(userId, body);
	}

	deleteUser(userId: string): Promise<SuccessResponse> {
		return this.users.deleteUser(userId);
	}

	getUserProfiles(userId: string): Promise<AdminUserProfile[]> {
		return this.users.getUserProfiles(userId);
	}

	// ─── Profile policies ────────────────────────────────────────────────────
	listProfilePolicies(): Promise<ProfilePolicy[]> {
		return this.users.listProfilePolicies();
	}

	createProfilePolicy(body: CreateProfilePolicy): Promise<ProfilePolicy> {
		return this.users.createProfilePolicy(body);
	}

	updateProfilePolicy(id: string, body: UpdateProfilePolicy): Promise<ProfilePolicy> {
		return this.users.updateProfilePolicy(id, body);
	}

	/** Profiles that used the policy become unrestricted. */
	deleteProfilePolicy(id: string): Promise<DeleteProfilePolicyResponse> {
		return this.users.deleteProfilePolicy(id);
	}

	/** Every rule a policy can set, from core and enabled plugins; render the policy editor from these. */
	getProfilePolicyRules(): Promise<ProfilePolicyRuleDefinition[]> {
		return this.users.getProfilePolicyRules();
	}

	getProfilePolicyTemplates(): Promise<ProfilePolicyTemplate[]> {
		return this.users.getProfilePolicyTemplates();
	}

	getContentRatings(): Promise<ContentRatingCatalog> {
		return this.users.getContentRatings();
	}

	createUserProfile(userId: string, body: AdminCreateUserProfile): Promise<AdminUserProfile> {
		return this.users.createUserProfile(userId, body);
	}

	updateUserProfile(userId: string, profileId: string, body: AdminUpdateUserProfile): Promise<AdminUserProfile> {
		return this.users.updateUserProfile(userId, profileId, body);
	}

	deleteUserProfile(userId: string, profileId: string): Promise<SuccessResponse> {
		return this.users.deleteUserProfile(userId, profileId);
	}

	getUserProfilePreferences(userId: string, profileId: string): Promise<ProfilePreferences> {
		return this.users.getUserProfilePreferences(userId, profileId);
	}

	updateUserProfilePreferences(userId: string, profileId: string, body: UpdateProfilePreferences): Promise<ProfilePreferences> {
		return this.users.updateUserProfilePreferences(userId, profileId, body);
	}

	resetUserProfilePreferences(userId: string, profileId: string): Promise<ProfilePreferences> {
		return this.users.resetUserProfilePreferences(userId, profileId);
	}

	getMetadataProviderConfigurations(): Promise<MetadataProviderConfiguration[]> {
		return this.settings.getMetadataProviderConfigurations();
	}

	updateMetadataProviderConfiguration(
		providerId: string,
		body: { priority?: number; enabled?: boolean },
	): Promise<MetadataProviderConfiguration> {
		return this.settings.updateMetadataProviderConfiguration(providerId, body);
	}

	/** Persists provider priority order (first = highest priority). */
	reorderMetadataProviderConfigurations(providerIds: string[]): Promise<MetadataProviderConfiguration[]> {
		return this.settings.reorderMetadataProviderConfigurations(providerIds);
	}

	getStats(): Promise<AdminStats> {
		return this.settings.getStats();
	}

	getCacheStats(): Promise<AdminCacheStats> {
		return this.settings.getCacheStats();
	}

	/** Previews or deletes the optimized image copies; the originals stay. Dry run is the default. */
	purgeImageCache(options: { dryRun?: boolean } = {}): Promise<ImageCachePurgeResult> {
		return this.settings.purgeImageCache(options);
	}

	getAnalytics(days?: number): Promise<AdminAnalytics> {
		return this.settings.getAnalytics(days);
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
	getEndedLiveSessions(options: { limit?: number } = {}): Promise<AdminEndedLiveSessionsResponse> {
		return this.users.getEndedLiveSessions(options);
	}

	getLiveActivity(): Promise<AdminLiveActivityResponse> {
		return this.users.getLiveActivity();
	}

	terminateLiveStreams(body: BulkTerminateSessions): Promise<BulkTerminateSessionsResult> {
		return this.users.terminateLiveStreams(body);
	}

	terminateLiveStream(sessionId: string, reason?: string): Promise<void> {
		return this.users.terminateLiveStream(sessionId, reason);
	}

	getResources(query?: { hours?: number | undefined }): Promise<AdminResourcesResponse> {
		return this.settings.getResources(query);
	}

	getFfmpegCapabilities(): Promise<AdminFfmpegCapabilities> {
		return this.settings.getFfmpegCapabilities();
	}

	refreshFfmpegCapabilities(): Promise<AdminFfmpegCapabilities> {
		return this.settings.refreshFfmpegCapabilities();
	}

	getPluginConfig(pluginId: string): Promise<PluginConfigDetails> {
		return this.plugins.getPluginConfig(pluginId);
	}

	updatePluginConfig(pluginId: string, body: Record<string, unknown>): Promise<PluginConfigDetails> {
		return this.plugins.updatePluginConfig(pluginId, body);
	}

	setPluginsEnabled(body: PluginBulkStateBody): Promise<PluginBulkStateResult> {
		return this.plugins.setPluginsEnabled(body);
	}

	setPluginPinned(pluginId: string, pinned: boolean): Promise<PluginAdminStatus> {
		return this.plugins.setPluginPinned(pluginId, pinned);
	}

	setPluginCsp(pluginId: string, enabled: boolean): Promise<PluginAdminStatus> {
		return this.plugins.setPluginCsp(pluginId, enabled);
	}

	resetPluginConfig(pluginId: string, body: ResetPluginConfigBody = {}): Promise<PluginConfigDetails> {
		return this.plugins.resetPluginConfig(pluginId, body);
	}

	exportPluginConfig(pluginId: string): Promise<PluginConfigExport> {
		return this.plugins.exportPluginConfig(pluginId);
	}

	importPluginConfig(pluginId: string, body: PluginConfigExport): Promise<PluginConfigDetails> {
		return this.plugins.importPluginConfig(pluginId, body);
	}

	getLogFiles(): Promise<AdminLogFileInfo[]> {
		return this.logs.getLogFiles();
	}

	getLogs(query?: AdminLogsQuery): Promise<AdminLogsPage> {
		return this.logs.getLogs(query);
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
		return this.logs.getAuditSummary(query);
	}

	getAudit(query?: AdminAuditQueryParams): Promise<AdminAuditPage> {
		return this.logs.getAudit(query);
	}

	getAuditOptions(): Promise<AdminAuditOptions> {
		return this.logs.getAuditOptions();
	}

	deleteLogFile(fileId: string): Promise<SuccessResponse> {
		return this.logs.deleteLogFile(fileId);
	}

	/** With `dryRun` the call only counts the log files that would be removed. */
	cleanupLogs(retentionDays?: number, options: { dryRun?: boolean | undefined } = {}): Promise<LogCleanupResult> {
		return this.logs.cleanupLogs(retentionDays, options);
	}

	// ─── Trickplay ────────────────────────────────────────────────────────────
	/** Removes the core trickplay previews of one media file. */
	deleteTrickplay(mediaFileId: string): Promise<TrickplayDeleteResult> {
		return this.sidecars.deleteTrickplay(mediaFileId);
	}

	/** Removes the core trickplay previews of up to 500 media files at once. */
	deleteTrickplayMany(mediaFileIds: string[], options: { dryRun?: boolean | undefined } = {}): Promise<TrickplayDeleteResult> {
		return this.sidecars.deleteTrickplayMany(mediaFileIds, options);
	}

	/** Artifact rows per owner (core or plugin) and kind. */
	getArtifactStats(): Promise<PluginArtifactStats> {
		return this.sidecars.getArtifactStats();
	}

	getTrickplayStats(): Promise<TrickplayStats> {
		return this.sidecars.getTrickplayStats();
	}

	/** Where generated derivatives live and which old directories are unreachable. */
	getDerivativesSummary(): Promise<DerivativesSummary> {
		return this.sidecars.getDerivativesSummary();
	}

	migrateTrickplayStorage(body: TrickplayStorageMigrationRequest): Promise<TrickplayStorageMigrationResult> {
		return this.sidecars.migrateTrickplayStorage(body);
	}

	deleteOrphanTrickplayStorage(body: TrickplayOrphanDeleteRequest): Promise<TrickplayOrphanDeleteResult> {
		return this.sidecars.deleteOrphanTrickplayStorage(body);
	}

	regenerateTrickplay(body: TrickplayRegenerateRequest): Promise<TrickplayRegenerationQueued> {
		return this.sidecars.regenerateTrickplay(body);
	}

	getTrickplayRegenerationReport(operationId: string): Promise<TrickplayRegenerationReport> {
		return this.sidecars.getTrickplayRegenerationReport(operationId);
	}

	generateAllTrickplay(): Promise<EnqueuedCountResponse> {
		return this.sidecars.generateAllTrickplay();
	}

	/** The server queues the sweep and answers with the queued operation (202). */
	deleteOrphanMetadata(): Promise<OperationQueuedResponse> {
		return this.sidecars.deleteOrphanMetadata();
	}

	refreshMetadata(metadataId?: string, metadataIds?: string[]): Promise<OperationQueuedResponse> {
		return this.sidecars.refreshMetadata(metadataId, metadataIds);
	}

	browseFilesystem(path?: string): Promise<AdminFilesystemBrowse> {
		return this.settings.browseFilesystem(path);
	}

	getDatabaseBackups(): Promise<AdminDatabaseBackupWithManifest[]> {
		return this.database.getDatabaseBackups();
	}

	createDatabaseBackup(): Promise<AdminDatabaseBackupWithManifest> {
		return this.database.createDatabaseBackup();
	}

	/** Stores an uploaded SQLite backup; the server refuses it unless backup upload is turned on in system settings. */
	uploadDatabaseBackup(file: Blob): Promise<AdminDatabaseBackupWithManifest> {
		return this.database.uploadDatabaseBackup(file);
	}

	getNotificationWebhook(): Promise<NotificationWebhook> {
		return this.settings.getNotificationWebhook();
	}

	updateNotificationWebhook(body: UpdateNotificationWebhookBody): Promise<NotificationWebhook> {
		return this.settings.updateNotificationWebhook(body);
	}

	/** Runs SQLite's quick consistency check on the live database. */
	getDatabaseIntegrity(): Promise<DatabaseIntegrity> {
		return this.database.getDatabaseIntegrity();
	}

	/** Lists the migrations this server ships and how many the database has applied. */
	getDatabaseMigrations(): Promise<DatabaseMigrationStatus> {
		return this.database.getDatabaseMigrations();
	}

	/** Refreshes SQLite's planner statistics (`PRAGMA optimize`). */
	optimizeDatabase(): Promise<SuccessResponse> {
		return this.database.optimizeDatabase();
	}

	deleteDatabaseBackup(fileName: string): Promise<SuccessResponse> {
		return this.database.deleteDatabaseBackup(fileName);
	}

	restoreDatabase(
		fileName: string,
		options: {
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
			confirmToken?: string | undefined;
		} = {},
	): Promise<AdminDatabaseRestoreWithManifest> {
		return this.database.restoreDatabase(fileName, options);
	}

	getApiKeys(): Promise<ApiKey[]> {
		return this.apiKeys.getApiKeys();
	}

	createApiKey(body: CreateApiKeyRequest): Promise<ApiKeyCreated> {
		return this.apiKeys.createApiKey(body);
	}

	updateApiKey(id: string, body: UpdateApiKeyRequest): Promise<ApiKey> {
		return this.apiKeys.updateApiKey(id, body);
	}

	rotateApiKey(id: string): Promise<ApiKeyCreated> {
		return this.apiKeys.rotateApiKey(id);
	}

	revokeApiKey(id: string): Promise<void> {
		return this.apiKeys.revokeApiKey(id);
	}

	/** Declared vs runtime contributions and live quota use for one plugin. */
	getPluginContributions(pluginId: string): Promise<PluginContributionsView> {
		return this.plugins.getPluginContributions(pluginId);
	}

	getPlugins(): Promise<PluginAdminStatus[]> {
		return this.plugins.getPlugins();
	}

	reloadPlugins(): Promise<PluginAdminStatus[]> {
		return this.plugins.reloadPlugins();
	}

	enablePlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this.plugins.enablePlugin(pluginId);
	}

	disablePlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this.plugins.disablePlugin(pluginId);
	}

	/** The manifest declarations, stored consent and the server's approve/revoke decisions. */
	getPluginGrant(pluginId: string): Promise<PluginGrantView> {
		return this.plugins.getPluginGrant(pluginId);
	}

	/** Omitting `capabilities` grants every declared capability. */
	approvePluginGrant(pluginId: string, body: ApprovePluginGrantBody = {}): Promise<PluginGrantView> {
		return this.plugins.approvePluginGrant(pluginId, body);
	}

	revokePluginGrant(pluginId: string): Promise<PluginGrantView> {
		return this.plugins.revokePluginGrant(pluginId);
	}

	/**
	 * In-memory failure-isolation counters since boot (never persisted). A
	 * `pluginId` narrows the snapshot to one plugin.
	 */
	getPluginOperationStats(pluginId?: string): Promise<PluginOperationStatsView> {
		return this.plugins.getPluginOperationStats(pluginId);
	}

	/** Clears one operation's circuit, or every circuit of the plugin when `operation` is omitted. */
	resetPluginOperationCircuits(pluginId: string, body: ResetPluginOperationBody = {}): Promise<PluginOperationStatsView> {
		return this.plugins.resetPluginOperationCircuits(pluginId, body);
	}

	getPluginUiSettings(pluginId: string): Promise<PluginUiSettings> {
		return this.plugins.getPluginUiSettings(pluginId);
	}

	updatePluginUiSettings(pluginId: string, body: UpdatePluginUiSettingsBody): Promise<PluginUiSettings> {
		return this.plugins.updatePluginUiSettings(pluginId, body);
	}

	/** Clears every switch so the plugin's whole UI is visible again. */
	resetPluginUiSettings(pluginId: string): Promise<PluginUiSettings> {
		return this.plugins.resetPluginUiSettings(pluginId);
	}

	reloadPlugin(pluginId: string): Promise<PluginAdminStatus> {
		return this.plugins.reloadPlugin(pluginId);
	}

	// ─── Plugin catalog ───────────────────────────────────────────────────────
	getPluginRepositories(): Promise<PluginRepository[]> {
		return this.plugins.getPluginRepositories();
	}

	createPluginRepository(body: { name: string; url: string; token?: string }): Promise<PluginRepository> {
		return this.plugins.createPluginRepository(body);
	}

	updatePluginRepository(repositoryId: string, body: UpdatePluginRepositoryBody): Promise<PluginRepository> {
		return this.plugins.updatePluginRepository(repositoryId, body);
	}

	deletePluginRepository(repositoryId: string): Promise<void> {
		return this.plugins.deletePluginRepository(repositoryId);
	}

	refreshPluginRepository(repositoryId: string): Promise<PluginRepository> {
		return this.plugins.refreshPluginRepository(repositoryId);
	}

	getPluginCatalog(): Promise<PluginCatalogResult> {
		return this.plugins.getPluginCatalog();
	}

	installCatalogPlugin(body: InstallCatalogPluginBody): Promise<InstallCatalogPluginResponse> {
		return this.plugins.installCatalogPlugin(body);
	}

	/** Dry run of an archive install: reports what would change, installs nothing. */
	validatePluginArchive(file: File): Promise<PluginValidationResult> {
		return this.plugins.validatePluginArchive(file);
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

	uninstallPlugin(pluginId: string, options: { dryRun?: boolean; confirm?: string } = {}): Promise<UninstallPluginResult> {
		return this.plugins.uninstallPlugin(pluginId, options);
	}

	getDownloadJobs(query?: AdminDownloadJobsQuery): Promise<AdminDownloadsResponse> {
		return this.workers.getDownloadJobs(query);
	}

	deleteDownloadJob(jobId: string): Promise<void> {
		return this.workers.deleteDownloadJob(jobId);
	}

	// ─── Announcement ─────────────────────────────────────────────────────────
	getAnnouncement(): Promise<Announcement | null> {
		return this.settings.getAnnouncement();
	}

	/** Creates the banner when none exists and patches only the supplied fields otherwise; `link: null` clears the call to action. */
	updateAnnouncement(body: AdminUpdateAnnouncement): Promise<Announcement> {
		return this.settings.updateAnnouncement(body);
	}

	deleteAnnouncement(): Promise<void> {
		return this.settings.deleteAnnouncement();
	}

	// ─── Audit, dashboard and reports ────────────────────────────────────────
	/** Downloads the matching audit entries as CSV or JSON Lines; the raw response keeps the attachment headers. */
	exportAudit(query?: AdminAuditExportQuery): Promise<Response> {
		return this.logs.exportAudit(query);
	}

	getDiagnostics(): Promise<Response> {
		return this.logs.getDiagnostics();
	}

	getPreMajorChecklist(): Promise<PreMajorChecklist> {
		return this.settings.getPreMajorChecklist();
	}

	exportResources(query?: { hours?: number | undefined; format?: "csv" | "json" | undefined }): Promise<Response> {
		return this.logs.exportResources(query);
	}

	// ─── Offsite backups ──────────────────────────────────────────────────────
	/** Targets are configured via the `system.database.backupTargets` system setting; this lists them with their last run status. */
	getBackupTargets(): Promise<BackupTargetView[]> {
		return this.database.getBackupTargets();
	}

	testBackupTarget(id: string): Promise<BackupTargetResult> {
		return this.database.testBackupTarget(id);
	}

	runBackupTarget(id: string): Promise<BackupTargetResult> {
		return this.database.runBackupTarget(id);
	}

	/** Downloads a stored SQLite backup; `X-Backup-Manifest-Status` reports its manifest state. */
	downloadDatabaseBackup(fileName: string): Promise<Response> {
		return this.database.downloadDatabaseBackup(fileName);
	}

	/** Read-only validation of a restore: row counts, migrations, streams, disk space and the path remap plan. */
	previewDatabaseRestore(body: {
		fileName: string;
		force?: boolean | undefined;
		pathRemap?: Array<{ from: string; to: string }> | undefined;
	}): Promise<AdminDatabaseRestorePreview & MaintenancePreviewResponse> {
		return this.database.previewDatabaseRestore(body);
	}

	getDownloadsAutoDeletePreview(): Promise<AutoDeletePreview> {
		return this.workers.getDownloadsAutoDeletePreview();
	}

	// ─── Logs and live sessions ───────────────────────────────────────────────
	/** Downloads the FFmpeg log archive of a live or recently ended session. */
	getLiveSessionLog(sessionId: string): Promise<Response> {
		return this.logs.getLiveSessionLog(sessionId);
	}

	getLogsBundle(): Promise<Response> {
		return this.logs.getLogsBundle();
	}

	downloadLog(fileId: string): Promise<Response> {
		return this.logs.downloadLog(fileId);
	}

	// ─── Plugins ──────────────────────────────────────────────────────────────
	/** Uploads a plugin archive using fetch; use `installPluginArchive` for upload-progress events. */
	installPluginUpload(file: Blob): Promise<InstallCatalogPluginResponse> {
		return this.plugins.installPluginUpload(file);
	}

	getPlugin<F extends string>(pluginId: string, query?: PluginByIdQuery<F>): Promise<SelectFields<PluginByIdResponse, F>> {
		return this.plugins.getPlugin(pluginId, query);
	}

	// ─── Sidecars ─────────────────────────────────────────────────────────────
	getOrphanSidecars(query?: OrphanSidecarsQuery): Promise<PaginatedResponse<OrphanSidecar>> {
		return this.sidecars.getOrphanSidecars(query);
	}

	deleteOrphanSidecars(body: {
		libraryId: string;
		paths: string[];
		confirm?: boolean | undefined;
	}): Promise<DeletedOrphanSidecarsResponse> {
		return this.sidecars.deleteOrphanSidecars(body);
	}

	moveOrphanSidecars(body: { libraryId: string; paths: string[]; targetFolder: string }): Promise<MovedOrphanSidecarsResponse> {
		return this.sidecars.moveOrphanSidecars(body);
	}

	exportOrphanSidecars(query?: OrphanSidecarsQuery & { format?: string | undefined }): Promise<Response> {
		return this.sidecars.exportOrphanSidecars(query);
	}

	rebuildSidecars(body: SidecarRebuildBody): Promise<SidecarRebuildResult> {
		return this.sidecars.rebuildSidecars(body);
	}

	previewSidecarRebuild(body: SidecarRebuildBody): Promise<SidecarRebuildPreview> {
		return this.sidecars.previewSidecarRebuild(body);
	}

	saveSidecars(body: { metadataId: string; noOverwrite?: boolean | undefined }): Promise<SidecarRebuildResult> {
		return this.sidecars.saveSidecars(body);
	}

	// ─── Trickplay, transfers, curation and worker jobs ──────────────────────
	generateTrickplay(mediaFileId: string): Promise<GenerateTrickplayResponse> {
		return this.sidecars.generateTrickplay(mediaFileId);
	}

	previewProgressTransfer(userId: string, body: SeriesProgressTransferBody): Promise<SeriesProgressTransferPreview> {
		return this.users.previewProgressTransfer(userId, body);
	}

	transferProgress(userId: string, body: SeriesProgressTransferBody): Promise<SeriesProgressTransferResult> {
		return this.users.transferProgress(userId, body);
	}

	getCurationFindings(query?: CurationFindingsQuery): Promise<PaginatedResponse<CurationFinding>> {
		return this.sidecars.getCurationFindings(query);
	}

	matchCurationFindings(body: CurationMatchBody): Promise<CurationMatchResult> {
		return this.sidecars.matchCurationFindings(body);
	}

	blockCurationPaths(body: CurationBlockBody): Promise<CurationBlockResult> {
		return this.sidecars.blockCurationPaths(body);
	}

	importCurationFinding(body: CurationImportBody): Promise<CurationImportResult> {
		return this.sidecars.importCurationFinding(body);
	}

	/** Ignores findings of one source until they are restored (`ignored: false`). */
	ignoreCurationFindings(body: CurationIgnoreBody): Promise<CurationIgnoreResult> {
		return this.sidecars.ignoreCurationFindings(body);
	}

	/** Searches the providers for the title parsed from a scan finding's file name; runs only when called. */
	getCurationCandidates(query: CurationCandidatesQuery): Promise<CurationCandidatesResponse> {
		return this.sidecars.getCurationCandidates(query);
	}

	/** Queues the metadata match audit over the whole catalog; suspect files become `audit` findings. */
	runCurationAudit(): Promise<OperationQueuedResponse> {
		return this.sidecars.runCurationAudit();
	}

	/** Queues an FFmpeg decode check over the libraries; files with errors become `decode` findings. */
	runCurationDecodeCheck(body: CurationDecodeCheckBody): Promise<OperationQueuedResponse> {
		return this.sidecars.runCurationDecodeCheck(body);
	}

	getWorkerJob(jobId: string): Promise<WorkerJob> {
		return this.workers.getWorkerJob(jobId);
	}

	// ─── Metadata merge and split ────────────────────────────────────────────
	previewMetadataMerge(metadataId: string, body: { sourceIds: string[] }): Promise<MetadataMergePreview> {
		return this.sidecars.previewMetadataMerge(metadataId, body);
	}

	/** Merges up to 20 duplicate titles into the target in one transaction. */
	mergeMetadata(metadataId: string, body: { sourceIds: string[] }): Promise<MetadataMergeResult> {
		return this.sidecars.mergeMetadata(metadataId, body);
	}

	previewMetadataSplit(metadataId: string, body: MetadataSplitBody): Promise<MetadataSplitPreview> {
		return this.sidecars.previewMetadataSplit(metadataId, body);
	}

	/** Splits one title into per-library or per-folder titles; the largest group keeps the original. */
	splitMetadata(metadataId: string, body: MetadataSplitBody): Promise<MetadataSplitResult> {
		return this.sidecars.splitMetadata(metadataId, body);
	}
}
