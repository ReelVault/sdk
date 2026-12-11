import type {
	ActiveSessionsResponse,
	BatchSmartPlayResponse,
	ChangePasswordRequest,
	ChangePasswordResponse,
	ContinueWatchingQuery,
	ContinueWatchingResponse,
	EpisodeOrderBody,
	HistoryExportQuery,
	HydratedWatchlistItem,
	InsightsRange,
	MediaSubtitleDelayResponse,
	MeNavigation,
	MePermissions,
	MetadataPlaybackProgress,
	NextUpMaxAgeBody,
	NextUpMaxAgeResult,
	NextUpRejection,
	NextUpRewatch,
	NextUpRules,
	ProfileInsights,
	SeriesOrder,
	SeriesSpecials,
	SeriesSubtitleDelayResponse,
	SessionResponse,
	SmartPlayResponse,
	SpecialsPolicy,
	SuccessResponse,
	TwoFactorBackupCodes,
	TwoFactorConfirmRequest,
	TwoFactorDisableResponse,
	TwoFactorEnrollment,
	TwoFactorSignInResponse,
	TwoFactorStatus,
	WrappedInsights,
} from "@sdk/common";
import type { FieldsQuery, SelectFields } from "@sdk/common/fields";
import type { WatchedState, WatchlistMembership } from "@sdk/common/operation-results";
import type { CursorPaginationQuery, PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import type {
	StreamPrefs,
	UpdatePlaybackProgress,
	WatchStateBulk,
	WatchStateBulkResult,
	WatchStateScope,
	WatchStatusesResponse,
} from "@sdk/common/playback-progress.types";
import type { UpdateUserRatingRequest, UserRating, UserRatingFilters, UserRatingSorting } from "@sdk/common/user-ratings.types";
import type { CreateWatchedHistory, WatchedHistoryWithRelations } from "@sdk/common/watched-history.types";
import type {
	Watchlist,
	WatchlistBulkResponse,
	WatchlistClearResponse,
	WatchlistFilters,
	WatchlistSorting,
	WatchlistStatusesResponse,
} from "@sdk/common/watchlist.types";
import { BaseResource } from "../core/base-resource";

/** Raw download: the SDK returns bytes and headers, never parses CSV or JSON. */
export interface HistoryExport {
	data: Uint8Array;
	contentType: string;
	filename: string;
}

export class MeClient extends BaseResource {
	// Account & Session
	get(): Promise<SessionResponse> {
		return this._get("/me");
	}

	/** The permissions and capability decisions the server enforces for the active profile. */
	getPermissions(): Promise<MePermissions> {
		return this._get("/me/permissions");
	}

	listSessions(query?: PaginationQuery): Promise<ActiveSessionsResponse> {
		return this._get("/me/sessions", { query });
	}

	revokeSession(sessionId: string): Promise<SuccessResponse> {
		return this._delete(`/me/sessions/${encodeURIComponent(sessionId)}`);
	}

	/** Signs out every session except the current one. */
	revokeOtherSessions(): Promise<SuccessResponse> {
		return this._post("/me/sessions/revoke-others", { body: undefined });
	}

	/** Revokes every other session and keeps the current one signed in. */
	changePassword(body: ChangePasswordRequest): Promise<ChangePasswordResponse> {
		return this._put("/me/password", { body });
	}

	/** Whether two-factor is on and how many backup codes are left. */
	getTwoFactor(): Promise<TwoFactorStatus> {
		return this._get("/me/two-factor");
	}

	startTwoFactor(password: string): Promise<TwoFactorEnrollment> {
		return this._post("/me/two-factor", { body: { password } });
	}

	/** Turns two-factor on with a 6-digit authenticator code. */
	confirmTwoFactor(body: TwoFactorConfirmRequest): Promise<TwoFactorSignInResponse> {
		return this._post("/me/two-factor/confirm", { body });
	}

	disableTwoFactor(password: string): Promise<TwoFactorDisableResponse> {
		return this._post("/me/two-factor/disable", { body: { password } });
	}

	regenerateBackupCodes(password: string): Promise<TwoFactorBackupCodes> {
		return this._post("/me/two-factor/backup-codes", { body: { password } });
	}

	/** The page ids the active profile may open. */
	getNavigation(): Promise<MeNavigation> {
		return this._get("/me/navigation");
	}

	// Playback & Progress
	/** Sorting and paused-title visibility are resolved by the server; a number is the legacy limit argument. */
	getContinueWatching(query?: ContinueWatchingQuery | number): Promise<ContinueWatchingResponse> {
		const resolved: ContinueWatchingQuery = typeof query === "number" ? { limit: query } : (query ?? { limit: 12 });

		return this._get("/me/continue-watching", { query: resolved });
	}

	/** Pins a title to the top of Continue Watching for the active profile. */
	pinContinueWatching(metadataId: string): Promise<SuccessResponse> {
		return this._put(`/me/continue-watching/${encodeURIComponent(metadataId)}/pin`);
	}

	/** Removes a title from the active profile's Continue Watching pins. */
	unpinContinueWatching(metadataId: string): Promise<SuccessResponse> {
		return this._delete(`/me/continue-watching/${encodeURIComponent(metadataId)}/pin`);
	}

	/** Removes a title from Continue Watching; resume positions are kept and playing the title again brings it back. */
	dismissContinueWatching(metadataId: string): Promise<SuccessResponse> {
		return this._delete(`/me/continue-watching/${metadataId}`);
	}

	getPlaybackProgress(metadataId: string): Promise<MetadataPlaybackProgress> {
		return this._get("/me/playback-progress", { query: { metadataId } });
	}

	updatePlaybackProgress(mediaFileId: string, body: UpdatePlaybackProgress): Promise<SuccessResponse> {
		return this._put(`/me/playback-progress/${encodeURIComponent(mediaFileId)}`, { body });
	}

	/** `scope` defaults to `title` on the server: every file of the title, not just this one. */
	resetPlaybackProgress(mediaFileId: string, options?: { scope?: WatchStateScope | undefined }): Promise<SuccessResponse> {
		return this._delete(`/me/playback-progress/${encodeURIComponent(mediaFileId)}`, {
			query: options?.scope ? { scope: options.scope } : undefined,
		});
	}

	setWatchStateBulk(body: WatchStateBulk): Promise<WatchStateBulkResult> {
		const path = body.watched ? "/me/watched-history/bulk-create" : "/me/watched-history/bulk-delete";

		return this._post(path, { body: { mediaFileIds: body.mediaFileIds } });
	}

	getStreamPrefs(mediaFileId: string): Promise<StreamPrefs> {
		return this._get(`/me/stream-prefs/${mediaFileId}`);
	}

	getPlaybackSuggestions(metadataId: string): Promise<SmartPlayResponse> {
		return this._get(`/me/playback-suggestions/${metadataId}`);
	}

	/** Batch smart-play suggestions + watchlist flags for card grids (max 50 ids). */
	getPlaybackSuggestionsBatch(metadataIds: string[]): Promise<BatchSmartPlayResponse> {
		return this._get("/me/playback-suggestions", { query: { metadataIds: metadataIds.join(",") } });
	}

	// Watchlist
	getWatchlist<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting,
	): Promise<PaginatedResponse<SelectFields<Watchlist, F>>>;
	getWatchlist<F extends string = string>(
		query: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting & { hydrate: true },
	): Promise<PaginatedResponse<HydratedWatchlistItem>>;
	getWatchlist<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting & { hydrate?: boolean },
	): Promise<PaginatedResponse<SelectFields<Watchlist, F>> | PaginatedResponse<HydratedWatchlistItem>> {
		return this._get("/me/watchlist", { query });
	}

	addToWatchlist(metadataId: string): Promise<SuccessResponse> {
		return this._put(`/me/watchlist/${encodeURIComponent(metadataId)}`);
	}

	removeFromWatchlist(metadataId: string): Promise<SuccessResponse> {
		return this._delete(`/me/watchlist/${metadataId}`);
	}

	/** Puts up to 500 titles on the watchlist; an unknown title rejects the whole request. */
	bulkAddToWatchlist(metadataIds: string[]): Promise<WatchlistBulkResponse> {
		return this._post("/me/watchlist/bulk-create", { body: { metadataIds } });
	}

	/** Takes up to 500 titles off the watchlist. */
	bulkRemoveFromWatchlist(metadataIds: string[]): Promise<WatchlistBulkResponse> {
		return this._post("/me/watchlist/bulk-delete", { body: { metadataIds } });
	}

	/** Removes every title from the watchlist of the active profile. */
	clearWatchlist(): Promise<WatchlistClearResponse> {
		return this._delete("/me/watchlist");
	}

	isInWatchlist(metadataId: string): Promise<WatchlistMembership> {
		return this._get(`/me/watchlist/${metadataId}`);
	}

	getWatchlistStatuses(metadataIds: string[]): Promise<WatchlistStatusesResponse> {
		return this._get("/me/watchlist/statuses", { query: { ids: metadataIds.join(",") } });
	}

	/** Batch watched / in-progress / unwatched state of titles for the active profile (up to 500 ids). */
	getWatchStatuses(metadataIds: string[]): Promise<WatchStatusesResponse> {
		return this._get("/me/watch-statuses", { query: { ids: metadataIds.join(",") } });
	}

	// Watched History
	getWatchedHistory(query?: CursorPaginationQuery): Promise<PaginatedResponse<WatchedHistoryWithRelations>> {
		return this._get("/me/watched-history", { query });
	}

	syncWatchedHistory(body: CreateWatchedHistory): Promise<SuccessResponse> {
		return this._post("/me/watched-history", { body });
	}

	getInsights(range: InsightsRange): Promise<ProfileInsights> {
		return this._get("/me/insights", { query: { range } });
	}

	getWrapped(year?: number): Promise<WrappedInsights> {
		return this._get("/me/wrapped", { query: year ? { year } : undefined });
	}

	isWatched(metadataId: string): Promise<WatchedState> {
		return this._get(`/me/watched-history/${metadataId}/watched`);
	}

	clearWatchedHistory(): Promise<SuccessResponse> {
		return this._delete("/me/watched-history");
	}

	/** Streams the active profile's history as raw bytes with the download's headers. */
	async exportHistory(query?: HistoryExportQuery): Promise<HistoryExport> {
		const response = await this._requestRaw("/me/watched-history/export", { query });
		const format = query?.format ?? "csv";

		return {
			data: new Uint8Array(await response.arrayBuffer()),
			contentType: response.headers.get("content-type") ?? "",
			filename: parseDownloadFilename(response.headers.get("content-disposition")) ?? `watch-history.${format}`,
		};
	}

	// User Ratings
	getRatings<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & UserRatingFilters & UserRatingSorting,
	): Promise<PaginatedResponse<SelectFields<UserRating, F>>> {
		return this._get("/me/ratings", { query });
	}

	/** Creates or replaces the active profile's rating; `ratingValue` is the precise 0–10 score, `null` clears it. */
	rate(metadataId: string, body: UpdateUserRatingRequest): Promise<UserRating> {
		return this._put(`/me/ratings/${encodeURIComponent(metadataId)}`, { body });
	}

	deleteRating(metadataId: string): Promise<SuccessResponse> {
		return this._delete(`/me/ratings/${metadataId}`);
	}

	// Series preferences
	getSeriesPreferences(metadataId: string): Promise<SeriesSpecials> {
		return this._get(`/me/series-preferences/${encodeURIComponent(metadataId)}`);
	}

	/** `separate` (default), `seasonZero` or `hidden`. */
	updateSeriesPreferences(metadataId: string, body: { policy: SpecialsPolicy }): Promise<SeriesSpecials> {
		return this._put(`/me/series-preferences/${encodeURIComponent(metadataId)}`, { body });
	}

	getSeriesOrder(metadataId: string): Promise<SeriesOrder> {
		return this._get(`/me/series-preferences/${encodeURIComponent(metadataId)}/order`);
	}

	/** `manual` requires an explicit `episodeIds` list; the other modes ignore it. */
	updateSeriesOrder(metadataId: string, body: EpisodeOrderBody): Promise<SeriesOrder> {
		return this._put(`/me/series-preferences/${encodeURIComponent(metadataId)}/order`, { body });
	}

	getSeriesSubtitleDelay(metadataId: string): Promise<SeriesSubtitleDelayResponse> {
		return this._get(`/me/series-preferences/${encodeURIComponent(metadataId)}/subtitle-delay`);
	}

	/** Delay in milliseconds, from -10000 to 10000; files without their own delay inherit it. */
	setSeriesSubtitleDelay(metadataId: string, delayMs: number): Promise<SeriesSubtitleDelayResponse> {
		return this._put(`/me/series-preferences/${encodeURIComponent(metadataId)}/subtitle-delay`, { body: { delayMs } });
	}

	resetSeriesSubtitleDelay(metadataId: string): Promise<SeriesSubtitleDelayResponse> {
		return this._delete(`/me/series-preferences/${encodeURIComponent(metadataId)}/subtitle-delay`);
	}

	/** Effective subtitle delay of one file: its override, its series' or zero. */
	getMediaFileSubtitleDelay(mediaFileId: string): Promise<MediaSubtitleDelayResponse> {
		return this._get(`/me/media-files/${encodeURIComponent(mediaFileId)}/subtitle-delay`);
	}

	setMediaFileSubtitleDelay(mediaFileId: string, delayMs: number): Promise<MediaSubtitleDelayResponse> {
		return this._put(`/me/media-files/${encodeURIComponent(mediaFileId)}/subtitle-delay`, { body: { delayMs } });
	}

	resetMediaFileSubtitleDelay(mediaFileId: string): Promise<MediaSubtitleDelayResponse> {
		return this._delete(`/me/media-files/${encodeURIComponent(mediaFileId)}/subtitle-delay`);
	}

	// Next Up rules
	getNextUpRules(): Promise<NextUpRules> {
		return this._get("/me/next-up/rules");
	}

	/** `null` removes the days-back limit on saved progress. */
	setNextUpMaxAgeDays(maxAgeDays: NextUpMaxAgeBody["maxAgeDays"]): Promise<NextUpMaxAgeResult> {
		return this._put("/me/next-up/rules", { body: { maxAgeDays } });
	}

	rejectNextUpSeries(metadataId: string): Promise<NextUpRejection> {
		return this._put(`/me/next-up/rejections/${encodeURIComponent(metadataId)}`);
	}

	restoreNextUpSeries(metadataId: string): Promise<NextUpRejection> {
		return this._delete(`/me/next-up/rejections/${encodeURIComponent(metadataId)}`);
	}

	markSeriesForRewatch(metadataId: string): Promise<NextUpRewatch> {
		return this._put(`/me/next-up/rewatch/${encodeURIComponent(metadataId)}`);
	}

	clearSeriesRewatch(metadataId: string): Promise<NextUpRewatch> {
		return this._delete(`/me/next-up/rewatch/${encodeURIComponent(metadataId)}`);
	}
}

/** Reads `filename*` (RFC 5987) first, then the plain `filename` of a Content-Disposition header. */
function parseDownloadFilename(disposition: string | null): string | undefined {
	if (!disposition) return undefined;

	let plain: string | undefined;
	let extended: string | undefined;
	for (const directive of disposition.split(";").slice(1)) {
		const separator = directive.indexOf("=");
		if (separator < 0) continue;

		const name = directive.slice(0, separator).trim().toLowerCase();
		const value = directive.slice(separator + 1).trim();
		if (name === "filename" && plain === undefined) {
			plain = unquote(value);
		} else if (name === "filename*" && extended === undefined) {
			extended = decodeExtendedFilename(value);
		}
	}

	return extended ?? plain;
}

function unquote(value: string): string | undefined {
	const unquoted = value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;

	return unquoted || undefined;
}

function decodeExtendedFilename(value: string): string | undefined {
	const parts = value.split("'");
	if (parts.length < 3) return undefined;

	try {
		const decoded = decodeURIComponent(parts.slice(2).join("'"));

		return decoded || undefined;
	} catch {
		return undefined;
	}
}
