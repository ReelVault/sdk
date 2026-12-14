import { t } from "./schema-t";

/**
 * The catalog of stable error codes the SDK itself declares: the problem
 * envelope (`ApiErrorResponse`), the `errorCode` fields of the shared
 * schemas, the plugin service codes and the action-decision reasons.
 * Clients branch on these values and translate them; the raw diagnostic
 * text stays for logs only.
 *
 * Follow-up: this is the seed, not the server's full registry. The server
 * declares hundreds of additional domain codes that are not catalogued
 * here yet; a later server work package generates/checks the full registry
 * and widens this union (including plugin-namespaced codes, which
 * `plugin/http` `fail()` currently cannot emit). Until then, an
 * uncatalogued server code is dropped by `ReelVaultError.code` (the raw
 * payload stays in `data`) and refused by the schemas below.
 */
export const ERROR_CODES = {
	announcementInvalid: "announcement.invalid",
	authSessionInvalid: "auth.session_invalid",
	backupTargetUnreachable: "backup.target_unreachable",
	curationAlreadyImported: "curation.already_imported",
	downloadFailed: "download.failed",
	downloadNotFound: "download.not_found",
	downloadQuotaExceeded: "download.quota_exceeded",
	historyEntryEpisodeMismatch: "history.entry.episode_mismatch",
	historyEntryFutureDate: "history.entry.future_date",
	historyEntryInvalidDate: "history.entry.invalid_date",
	historyEntryMediaMismatch: "history.entry.media_mismatch",
	historyExportInvalidRange: "history.export_invalid_range",
	libraryPathMissing: "library.path_missing",
	logsForbidden: "logs.forbidden",
	mediaFileNotFound: "media_file.not_found",
	metadataActiveStreams: "metadata.active_streams",
	notModified: "not_modified",
	outOfRange: "out_of_range",
	playbackBlocked: "playback.blocked",
	playbackSessionNotFound: "playback_session.not_found",
	pluginAlreadyInstalled: "plugin.already_installed",
	pluginCatalogEntryInvalid: "plugin.catalog_entry_invalid",
	pluginConfigUnreadable: "plugin.config_unreadable",
	pluginConsentNotGranted: "plugin.consent_not_granted",
	pluginIncompatible: "plugin.incompatible",
	pluginInvalidArchive: "plugin.invalid_archive",
	pluginLoadFailed: "plugin.load_failed",
	pluginManifestInvalid: "plugin.manifest_invalid",
	pluginRepositoryUnavailable: "plugin.repository_unavailable",
	pluginServiceDuplicate: "plugin.service_duplicate",
	pluginServiceIncompatible: "plugin.service_incompatible",
	pluginServiceInvalidId: "plugin.service_invalid_id",
	pluginServiceInvalidRange: "plugin.service_invalid_range",
	pluginServiceInvalidVersion: "plugin.service_invalid_version",
	pluginServiceMissing: "plugin.service_missing",
	serverUnavailable: "server.unavailable",
	streamSessionNotFound: "stream.session_not_found",
	tooLong: "too_long",
	updateNoRollback: "update.no_rollback",
	validationFailed: "validation.failed",
	workerExecutionFailed: "worker.execution_failed",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

const ERROR_CODE_VALUES: readonly ErrorCode[] = Object.values(ERROR_CODES);
const ERROR_CODE_SET: ReadonlySet<string> = new Set(ERROR_CODE_VALUES);

/** True when `value` is one of the catalogued {@link ErrorCode}s. */
export function isErrorCode(value: string): value is ErrorCode {
	return ERROR_CODE_SET.has(value);
}

export const ErrorCodeSchema = t.Union(
	ERROR_CODE_VALUES.map((code) => t.Literal(code)),
	{ $id: "ErrorCode" },
);
