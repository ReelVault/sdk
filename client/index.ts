/**
 * Compatibility aliases for names that used to be declared in client resources.
 * New code should import the canonical shapes from `@sdk/common`.
 */
export type {
	AdminAuditExportQuery,
	AdminDashboard,
	AdminDatabaseRestorePreview as RestorePreview,
	ApprovePluginGrantBody,
	AutoDeletePreview,
	BackupTarget,
	BackupTargetResult,
	BackupTargetView,
	BulkRefreshItem as DownloadItemResult,
	CurationBlockBody,
	CurationCandidatesResponse,
	CurationFinding,
	CurationFindingsQuery,
	CurationIgnoreBody,
	CurationImportBody,
	CurationItemResult,
	CurationMatchBody,
	CurationReason,
	CurationSource,
	CurationSuspect,
	DetailsViewSection,
	DownloadsListItem,
	DownloadsListQuery,
	DownloadsListResponse,
	EpisodeNeighborsResponse as EpisodeNeighbors,
	EpisodeOrderBody,
	EpisodeOrderMode,
	EpisodeSummary as EpisodeReference,
	HistoryExportFormat,
	HistoryExportQuery,
	MediaChapter as MediaFileChapter,
	MediaSubtitleDelayResponse as MediaFileSubtitleDelay,
	MetadataDetailsView,
	MetadataDetailsViewQuery,
	MetadataMergePreview,
	MetadataMergeResult,
	MetadataSplitBody,
	MetadataSplitPreview,
	MetadataSplitResult,
	NextUpRejection,
	NextUpRewatch,
	NextUpRules,
	PinDownloadResult,
	PluginGrantStatus,
	PluginGrantStored,
	PluginGrantView,
	PluginOperationCircuitState,
	PluginOperationStatsEntry,
	PluginOperationStatsQuery,
	PluginOperationStatsView,
	PreMajorChecklist,
	PreMajorChecklistItem,
	ProgressTransferCounts,
	ResetPluginOperationBody,
	SeriesOrder,
	SeriesProgressResponse as SeriesProgress,
	SeriesProgressTransferBody as ProgressTransferBody,
	SeriesProgressTransferMode as ProgressTransferMode,
	SeriesProgressTransferPreview as ProgressTransferPreview,
	SeriesProgressTransferResult as ProgressTransferResult,
	SeriesSpecials,
	SeriesSubtitleDelayResponse as SeriesSubtitleDelay,
	SidecarRebuildBody,
	SidecarRebuildPreview,
	SidecarRebuildResult,
	SmartDownloadBody,
	SmartDownloadEpisode,
	SmartDownloadLimitQuery,
	SmartDownloadPlan,
	SpecialsPolicy,
	UpNextResponse,
} from "@sdk/common";
export type {
	DiscoverCard,
	DiscoverQuery,
	DiscoverSection,
	DiscoverViewResponse,
	RandomPick,
	RandomPickQuery,
	Top10Item,
	Top10Query,
	Top10Response,
	Top10Window,
	UpcomingPage,
	UpcomingQuery,
} from "@sdk/common/discover.types";
export { ReelVaultClient } from "./core/app-client";
export { BaseResource } from "./core/base-resource";
export type { ValidationFieldError } from "./core/errors";
export { isRetryableStatus, NetworkError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "./core/errors";
export type { HttpRequestSpec } from "./core/http-client";
export { HttpClient } from "./core/http-client";
export type { RetryDecision } from "./core/retry";
export { canRetry, isRetryableError } from "./core/retry";
export type {
	ClientConfig,
	Fetcher,
	HeadersInput,
	QueryParams,
	RequestInterceptor,
	ResourceConfig,
	ResponseInterceptor,
} from "./core/types";
export { AdminClient } from "./resources/admin";
export { AnnouncementClient } from "./resources/announcement";
/** `@deprecated` Use the plugin entry point's `PluginAuthProvider` for host providers, or `PluginLoginProvider` for this login view. */
export type { PluginLoginBody, PluginLoginProvider as PluginAuthProvider, PluginLoginProvider } from "./resources/auth";
export { AuthClient } from "./resources/auth";
export { CatalogClient } from "./resources/catalog";
export { CollectionsClient } from "./resources/collections";
export { CompaniesClient } from "./resources/companies";
export { DiscoverClient } from "./resources/discover";
export type { DownloadBulkAction } from "./resources/downloads";
export { DownloadsClient } from "./resources/downloads";
export { EpisodesClient } from "./resources/episodes";
export { EventsClient } from "./resources/events";
export { GenresClient } from "./resources/genres";
export { HealthClient } from "./resources/health";
export { ImagesClient } from "./resources/images";
export { KeywordsClient } from "./resources/keywords";
export { LibrariesClient } from "./resources/libraries";
export type { HistoryExport } from "./resources/me";
export { MeClient } from "./resources/me";
export type { MarkerExportQuery } from "./resources/media";
export { MediaFileClient } from "./resources/media";
export type { UpNextEntry } from "./resources/metadata";
export { MetadataClient } from "./resources/metadata";
export { NotificationsClient } from "./resources/notifications";
export { PeopleClient } from "./resources/people";
export type { LiveSwitchBody, LiveSwitchResult } from "./resources/playback-sessions";
export { PlaybackSessionsClient } from "./resources/playback-sessions";
export { PlaylistsClient } from "./resources/playlists";
export type { PluginDispatchOptions } from "./resources/plugins";
export { PluginsClient } from "./resources/plugins";
export { ProfilesClient } from "./resources/profiles";
export { ProvidersClient } from "./resources/providers";
export { SearchClient } from "./resources/search";
export { SeasonsClient } from "./resources/seasons";
export { type GetServerOptions, ServerClient, type ServerInclude } from "./resources/server";

export { SetupClient } from "./resources/setup";

export { SubtitlesClient } from "./resources/subtitles";
