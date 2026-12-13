/**
 * Compatibility aliases for names that used to be declared in client resources.
 * New code should import the canonical shapes from `@sdk/common`.
 */
export type { BackupTarget, BackupTargetView } from "@sdk/common/admin-backup-targets";
export type {
	CurationBlockBody,
	CurationFinding,
	CurationIgnoreBody,
	CurationImportBody,
	CurationItemResult,
	CurationMatchBody,
	CurationSuspect,
} from "@sdk/common/admin-curation";
export type { MetadataSplitBody } from "@sdk/common/admin-merge-split";
export type { ProgressTransferCounts, SeriesProgressTransferBody as ProgressTransferBody } from "@sdk/common/admin-progress-transfer";
export type { BulkRefreshItem as DownloadItemResult } from "@sdk/common/bulk-refresh";
export type { DiscoverCard, RandomPick, RandomPickQuery, Top10Window, UpcomingQuery } from "@sdk/common/discover.types";
export type {
	DownloadsListItem,
	DownloadsListQuery,
	SmartDownloadBody,
	SmartDownloadPlan,
} from "@sdk/common/downloads";
export type {
	EpisodeNeighborsResponse as EpisodeNeighbors,
	EpisodeSummary as EpisodeReference,
	SeriesProgressResponse as SeriesProgress,
} from "@sdk/common/episode-navigation";
export type { HistoryExportQuery } from "@sdk/common/history-export";
export type { MediaChapter as MediaFileChapter, MediaFilePreferences } from "@sdk/common/media-chapters";
export type { ApprovePluginGrantBody, PluginGrantView } from "@sdk/common/plugin-grants";
export type {
	PluginOperationCircuitState,
	PluginOperationStatsEntry,
	PluginOperationStatsView,
	ResetPluginOperationBody,
} from "@sdk/common/plugin-operations";
export type { SeriesPreferences } from "@sdk/common/series-preferences";
export { ReelVaultClient } from "./core/app-client";
export { BaseResource } from "./core/base-resource";
export type { ValidationFieldError } from "./core/errors";
export { isRetryableStatus, NetworkError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "./core/errors";
export type { HttpRequestSpec } from "./core/http-client";
export { HttpClient } from "./core/http-client";
export { isRetryableError } from "./core/retry";
export type {
	ClientConfig,
	Fetcher,
	HeadersInput,
	QueryParams,
	RequestInterceptor,
	ResponseInterceptor,
} from "./core/types";
export type { PluginLoginBody, PluginLoginProvider } from "./resources/auth";
export type { DownloadBulkAction } from "./resources/downloads";
export type { HistoryExport } from "./resources/me";
export type { MarkerExportQuery } from "./resources/media";
export type { UpNextEntry } from "./resources/metadata";
export type { LiveSwitchBody, LiveSwitchResult } from "./resources/playback-sessions";
export type { PlaylistItemsWithCardsResponse, PlaylistItemWithCard } from "./resources/playlists";
export type { PluginDispatchOptions } from "./resources/plugins";
export type { GetServerOptions, ServerInclude } from "./resources/server";
