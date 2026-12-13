/**
 * Compatibility aliases for names that used to be declared in client resources.
 * New code should import the canonical shapes from `@sdk/common`.
 */
export type {
	ApprovePluginGrantBody,
	BackupTarget,
	BackupTargetView,
	BulkRefreshItem as DownloadItemResult,
	CurationBlockBody,
	CurationFinding,
	CurationIgnoreBody,
	CurationImportBody,
	CurationItemResult,
	CurationMatchBody,
	CurationSuspect,
	DownloadsListItem,
	DownloadsListQuery,
	EpisodeNeighborsResponse as EpisodeNeighbors,
	EpisodeSummary as EpisodeReference,
	HistoryExportQuery,
	MediaChapter as MediaFileChapter,
	MediaFilePreferences,
	MetadataSplitBody,
	PluginGrantView,
	PluginOperationCircuitState,
	PluginOperationStatsEntry,
	PluginOperationStatsView,
	ProgressTransferCounts,
	ResetPluginOperationBody,
	SeriesPreferences,
	SeriesProgressResponse as SeriesProgress,
	SeriesProgressTransferBody as ProgressTransferBody,
	SmartDownloadBody,
	SmartDownloadPlan,
} from "@sdk/common";
export type { DiscoverCard, RandomPick, RandomPickQuery, Top10Window, UpcomingQuery } from "@sdk/common/discover.types";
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
