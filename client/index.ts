export { ReelVaultClient } from "./core/app-client";

export { BaseResource } from "./core/base-resource";

export { InFlightDeduper, TtlCache } from "./core/cache";

export type { ApiProblemDetails } from "./core/errors";

export { isRetryableStatus, NetworkError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "./core/errors";

export { isRetryableError } from "./core/retry";

export { TokenManager } from "./core/token-manager";
export type {
	ClientConfig,
	Fetcher,
	HeadersInput,
	QueryParams,
	RequestInterceptor,
	ResourceConfig,
	ResponseInterceptor,
} from "./core/types";
export { assertValidPath } from "./core/validation";

export type {
	AdminAuditExportQuery,
	AdminDashboard,
	AutoDeletePreview,
	BackupTarget,
	BackupTargetResult,
	BackupTargetView,
	CurationBlockBody,
	CurationFinding,
	CurationFindingsQuery,
	CurationImportBody,
	CurationItemResult,
	CurationMatchBody,
	CurationReason,
	MetadataMergePreview,
	MetadataMergeResult,
	MetadataSplitBody,
	MetadataSplitPreview,
	MetadataSplitResult,
	PreMajorChecklist,
	PreMajorChecklistItem,
	ProgressTransferBody,
	ProgressTransferCounts,
	ProgressTransferMode,
	ProgressTransferPreview,
	ProgressTransferResult,
	RestorePreview,
	SidecarRebuildBody,
	SidecarRebuildPreview,
	SidecarRebuildResult,
} from "./resources/admin";
export { AdminClient } from "./resources/admin";

export type { PluginAuthProvider, PluginLoginBody } from "./resources/auth";
export { AuthClient } from "./resources/auth";
export { BootstrapClient } from "./resources/bootstrap";
export { CapabilitiesClient } from "./resources/capabilities";
export { CatalogClient } from "./resources/catalog";
export { CollectionsClient } from "./resources/collections";
export { CompaniesClient } from "./resources/companies";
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
} from "./resources/discover";
export { DiscoverClient } from "./resources/discover";

export type {
	DownloadAutoDeletePreview,
	DownloadBulkAction,
	DownloadBulkResult,
	DownloadItemResult,
	DownloadsListItem,
	DownloadsListQuery,
	DownloadsListResponse,
	PinDownloadResult,
	SmartDownloadBody,
	SmartDownloadEpisode,
	SmartDownloadLimitQuery,
	SmartDownloadPlan,
	SmartDownloadResult,
} from "./resources/downloads";
export { DownloadsClient } from "./resources/downloads";
export { EpisodesClient } from "./resources/episodes";
export { EventsClient } from "./resources/events";
export { GenresClient } from "./resources/genres";
export { HealthClient } from "./resources/health";

export { ImagesClient } from "./resources/images";

export { KeywordsClient } from "./resources/keywords";

export { LibrariesClient } from "./resources/libraries";
export type {
	EpisodeOrderMode,
	HistoryExport,
	HistoryExportFormat,
	HistoryExportQuery,
	MediaFileSubtitleDelay,
	NextUpRejection,
	NextUpRewatch,
	NextUpRules,
	SeriesOrder,
	SeriesSpecials,
	SeriesSubtitleDelay,
	SpecialsPolicy,
} from "./resources/me";
export { MeClient } from "./resources/me";

export type { MarkerExportQuery, MediaFileChapter } from "./resources/media";
export { MediaFileClient } from "./resources/media";

export type {
	DetailsViewSection,
	EpisodeNeighbors,
	EpisodeReference,
	MetadataDetailsView,
	MetadataDetailsViewQuery,
	SeriesProgress,
	UpNextEntry,
	UpNextResponse,
} from "./resources/metadata";
export { MetadataClient } from "./resources/metadata";

export { NotificationsClient } from "./resources/notifications";

export { PeopleClient } from "./resources/people";

export type { LiveSwitchBody, LiveSwitchResult } from "./resources/playback-sessions";
export { PlaybackSessionsClient } from "./resources/playback-sessions";

export type { PluginDispatchOptions } from "./resources/plugins";
export { PluginsClient } from "./resources/plugins";

export { ProfilesClient } from "./resources/profiles";

export { ProvidersClient } from "./resources/providers";

export { SearchClient } from "./resources/search";

export { SeasonsClient } from "./resources/seasons";

export { SetupClient } from "./resources/setup";

export { SubtitlesClient } from "./resources/subtitles";
