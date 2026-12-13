import type { InsightsRange, ProfileInsights, WrappedInsights } from "@sdk/common/activity";
import type {
	ActiveSessionsResponse,
	ChangePasswordRequest,
	ChangePasswordResponse,
	SessionResponse,
	TwoFactorBackupCodes,
	TwoFactorConfirmRequest,
	TwoFactorDisableResponse,
	TwoFactorEnrollment,
	TwoFactorSignInResponse,
	TwoFactorStatus,
} from "@sdk/common/auth";
import type { MeNavigation, MePermissions } from "@sdk/common/contract/actions";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
import type { SeriesProgressResponse, UpNextQuery, UpNextResponse } from "@sdk/common/episode-navigation";
import type { HistoryExportQuery } from "@sdk/common/history-export";
import type { MediaFilePreferences, UpdateMediaFilePreferencesBody } from "@sdk/common/media-chapters";
import type { MetadataWithRelation } from "@sdk/common/metadata.types";
import type { NextUpMaxAgeBody, NextUpMaxAgeResult, NextUpRules } from "@sdk/common/next-up";
import type { WatchlistMembership } from "@sdk/common/operation-results";
import type {
	MetadataPlaybackProgressItem,
	MetadataPlaybackProgressQuery,
	StreamPrefs,
	UpdatePlaybackProgress,
	WatchStateBulk,
	WatchStateBulkResult,
	WatchStateScope,
} from "@sdk/common/playback-progress.types";
import type { SeriesPreferences, UpdateSeriesPreferencesBody } from "@sdk/common/series-preferences";
import type { BatchSmartPlayResponse, ContinueWatchingQuery, ContinueWatchingResponse, SmartPlayResponse } from "@sdk/common/stream";
import type { AddTitleHistoryEntry, TitleHistoryQuery, TitleHistoryResponse } from "@sdk/common/title-history.types";
import type {
	UpdateUserRatingRequest,
	UserRating,
	UserRatingFilters,
	UserRatingInclude,
	UserRatingSorting,
} from "@sdk/common/user-ratings.types";
import type { CreateWatchedHistory, WatchedHistoryListItem, WatchedHistoryListQuery } from "@sdk/common/watched-history.types";
import type {
	HydratedWatchlistPage,
	WatchlistBulkResponse,
	WatchlistClearResponse,
	WatchlistFilters,
	WatchlistPage,
	WatchlistSorting,
} from "@sdk/common/watchlist.types";
import { BaseResource } from "../core/base-resource";
import { parseDownloadFilename } from "../core/content";
import type { RequestOptions } from "../core/types";

/** Raw download: the SDK returns bytes and headers, never parses CSV or JSON. */
export interface HistoryExport {
	data: Uint8Array;
	contentType: string;
	filename: string;
}

export class MeClient extends BaseResource {
	// Account & Session
	get(requestOptions?: RequestOptions): Promise<SessionResponse> {
		return this._get("/me", { signal: requestOptions?.signal, timeout: requestOptions?.timeoutMs, headers: requestOptions?.headers });
	}

	/** The permissions and capability decisions the server enforces for the active profile. */
	getPermissions(requestOptions?: RequestOptions): Promise<MePermissions> {
		return this._get("/me/permissions", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listSessions(query?: PaginationQuery, requestOptions?: RequestOptions): Promise<ActiveSessionsResponse> {
		return this._get("/me/sessions", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	revokeSession(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/sessions/${this.segment(sessionId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Signs out every session except the current one. */
	revokeOtherSessions(requestOptions?: RequestOptions): Promise<void> {
		return this._post<void>("/me/sessions/revoke-others", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Revokes every other session and keeps the current one signed in. */
	changePassword(body: ChangePasswordRequest, requestOptions?: RequestOptions): Promise<ChangePasswordResponse> {
		return this._put("/me/password", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Whether two-factor is on and how many backup codes are left. */
	getTwoFactor(requestOptions?: RequestOptions): Promise<TwoFactorStatus> {
		return this._get("/me/two-factor", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	startTwoFactor(password: string, requestOptions?: RequestOptions): Promise<TwoFactorEnrollment> {
		return this._post("/me/two-factor", {
			body: { password },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Turns two-factor on with a 6-digit authenticator code. */
	confirmTwoFactor(body: TwoFactorConfirmRequest, requestOptions?: RequestOptions): Promise<TwoFactorSignInResponse> {
		return this._post("/me/two-factor/confirm", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	disableTwoFactor(password: string, requestOptions?: RequestOptions): Promise<TwoFactorDisableResponse> {
		return this._post("/me/two-factor/disable", {
			body: { password },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	regenerateBackupCodes(password: string, requestOptions?: RequestOptions): Promise<TwoFactorBackupCodes> {
		return this._post("/me/two-factor/backup-codes", {
			body: { password },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The page ids the active profile may open. */
	getNavigation(requestOptions?: RequestOptions): Promise<MeNavigation> {
		return this._get("/me/navigation", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// Playback & Progress
	/** Sorting and paused-title visibility are resolved by the server; a number is the legacy limit argument. */
	getContinueWatching(query?: ContinueWatchingQuery | number, requestOptions?: RequestOptions): Promise<ContinueWatchingResponse> {
		const resolved: ContinueWatchingQuery = typeof query === "number" ? { limit: query } : (query ?? { limit: 12 });

		return this._get("/me/continue-watching", {
			query: resolved,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Pins a title to the top of Continue Watching for the active profile. */
	pinContinueWatching(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/me/continue-watching/${this.segment(metadataId)}/pin`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes a title from the active profile's Continue Watching pins. */
	unpinContinueWatching(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/continue-watching/${this.segment(metadataId)}/pin`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes a title from Continue Watching; resume positions are kept and playing the title again brings it back. */
	dismissContinueWatching(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/continue-watching/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPlaybackProgress<F extends string = string>(
		query: MetadataPlaybackProgressQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<MetadataPlaybackProgressItem, F>> {
		return this._get("/me/playback-progress", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updatePlaybackProgress(mediaFileId: string, body: UpdatePlaybackProgress, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/me/playback-progress/${this.segment(mediaFileId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** `scope` defaults to `title` on the server: every file of the title, not just this one. */
	resetPlaybackProgress(
		mediaFileId: string,
		options?: { scope?: WatchStateScope | undefined },
		requestOptions?: RequestOptions,
	): Promise<void> {
		return this._delete<void>(`/me/playback-progress/${this.segment(mediaFileId)}`, {
			query: options?.scope ? { scope: options.scope } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	setWatchStateBulk(body: WatchStateBulk, requestOptions?: RequestOptions): Promise<WatchStateBulkResult> {
		const path = body.watched ? "/me/watched-history/bulk-create" : "/me/watched-history/bulk-delete";

		return this._post(path, {
			body: { mediaFileIds: body.mediaFileIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Track selection is read through the media-file preferences. */
	getStreamPrefs(mediaFileId: string, requestOptions?: RequestOptions): Promise<StreamPrefs> {
		return this._get(`/me/media-files/${this.segment(mediaFileId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPlaybackSuggestions(metadataId: string, requestOptions?: RequestOptions): Promise<SmartPlayResponse> {
		return this._get(`/me/playback-suggestions/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Batch smart-play suggestions + watchlist flags for card grids (up to 500 ids; a longer list is a 400). */
	getPlaybackSuggestionsBatch(metadataIds: string[], requestOptions?: RequestOptions): Promise<BatchSmartPlayResponse> {
		return this._get("/me/playback-suggestions", {
			query: { metadataIds: metadataIds.join(",") },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// Watchlist
	getWatchlist<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting,
		requestOptions?: RequestOptions,
	): Promise<WatchlistPage<F>>;
	getWatchlist<F extends string = string>(
		query: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting & { hydrate: true },
		requestOptions?: RequestOptions,
	): Promise<HydratedWatchlistPage>;
	getWatchlist<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting & { hydrate?: boolean },
		requestOptions?: RequestOptions,
	): Promise<WatchlistPage<F> | HydratedWatchlistPage> {
		return this._get("/me/watchlist", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	addToWatchlist(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/me/watchlist/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	removeFromWatchlist(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/watchlist/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Puts up to 500 titles on the watchlist; an unknown title rejects the whole request. */
	bulkAddToWatchlist(metadataIds: string[], requestOptions?: RequestOptions): Promise<WatchlistBulkResponse> {
		return this._post("/me/watchlist/bulk-create", {
			body: { metadataIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Takes up to 500 titles off the watchlist. */
	bulkRemoveFromWatchlist(metadataIds: string[], requestOptions?: RequestOptions): Promise<WatchlistBulkResponse> {
		return this._post("/me/watchlist/bulk-delete", {
			body: { metadataIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes every title from the watchlist of the active profile. */
	clearWatchlist(requestOptions?: RequestOptions): Promise<WatchlistClearResponse> {
		return this._delete("/me/watchlist", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	isInWatchlist(metadataId: string, requestOptions?: RequestOptions): Promise<WatchlistMembership> {
		return this._get(`/me/watchlist/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Viewings of one title for the active profile, newest first, with its play counters. */
	getTitleHistory(metadataId: string, query?: TitleHistoryQuery, requestOptions?: RequestOptions): Promise<TitleHistoryResponse> {
		return this._get(`/me/title-history/${this.segment(metadataId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Records a completed viewing; repeating the same day and media file is a no-op. */
	addTitleViewing(metadataId: string, body: AddTitleHistoryEntry, requestOptions?: RequestOptions): Promise<void> {
		return this._post<void>(`/me/title-history/${this.segment(metadataId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// Watched History
	getWatchedHistory<F extends string = string>(
		query?: WatchedHistoryListQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<WatchedHistoryListItem, F>>> {
		return this._get("/me/watched-history", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	syncWatchedHistory(body: CreateWatchedHistory, requestOptions?: RequestOptions): Promise<void> {
		return this._post<void>("/me/watched-history", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getInsights(range: InsightsRange, requestOptions?: RequestOptions): Promise<ProfileInsights> {
		return this._get("/me/insights", {
			query: { range },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getWrapped(year?: number, requestOptions?: RequestOptions): Promise<WrappedInsights> {
		return this._get("/me/wrapped", {
			query: year ? { year } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes one of the active profile's own viewing rows. */
	deleteWatchedHistoryEntry(historyId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/watched-history/${this.segment(historyId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	clearWatchedHistory(requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>("/me/watched-history", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Streams the active profile's history as raw bytes with the download's headers. */
	async exportHistory(query?: HistoryExportQuery, requestOptions?: RequestOptions): Promise<HistoryExport> {
		const response = await this._requestRaw("/me/watched-history/export", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
		const format = query?.format ?? "csv";

		return {
			data: new Uint8Array(await response.arrayBuffer()),
			contentType: response.headers.get("content-type") ?? "",
			filename: parseDownloadFilename(response.headers.get("content-disposition")) ?? `watch-history.${format}`,
		};
	}

	// User Ratings
	getRatings<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & UserRatingFilters & UserRatingSorting & { include?: UserRatingInclude[] | undefined },
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<UserRating, F> & { metadata?: SelectFields<MetadataWithRelation, F> }>> {
		return this._get("/me/ratings", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Creates or replaces the active profile's rating; `rating` is the 0–2 bucket (0 = disliked, 1 = liked, 2 = loved). */
	rate(metadataId: string, body: UpdateUserRatingRequest, requestOptions?: RequestOptions): Promise<UserRating> {
		return this._put(`/me/ratings/${this.segment(metadataId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteRating(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/ratings/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Watched/total episode counts and the next and last watched episodes of a series. */
	getSeriesProgress(metadataId: string, requestOptions?: RequestOptions): Promise<SeriesProgressResponse> {
		return this._get(`/me/series/${this.segment(metadataId)}/progress`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Next few episodes of a series in the effective order, with the active profile's Next Up rules applied. */
	getSeriesUpNext(metadataId: string, query?: UpNextQuery, requestOptions?: RequestOptions): Promise<UpNextResponse> {
		return this._get(`/me/series/${this.segment(metadataId)}/up-next`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// Series and media-file preferences
	getSeriesPreferences(metadataId: string, requestOptions?: RequestOptions): Promise<SeriesPreferences> {
		return this._get(`/me/series/${this.segment(metadataId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Merge-patch: send only the fields to change. `subtitleDelayMs: null` removes the series delay; `order.mode: "manual"` needs `episodeIds`. */
	updateSeriesPreferences(
		metadataId: string,
		body: UpdateSeriesPreferencesBody,
		requestOptions?: RequestOptions,
	): Promise<SeriesPreferences> {
		return this._patch(`/me/series/${this.segment(metadataId)}/preferences`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getMediaFilePreferences(mediaFileId: string, requestOptions?: RequestOptions): Promise<MediaFilePreferences> {
		return this._get(`/me/media-files/${this.segment(mediaFileId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Merge-patch: `subtitleDelayMs: null` removes the file override so it falls back to its series. */
	updateMediaFilePreferences(
		mediaFileId: string,
		body: UpdateMediaFilePreferencesBody,
		requestOptions?: RequestOptions,
	): Promise<MediaFilePreferences> {
		return this._patch(`/me/media-files/${this.segment(mediaFileId)}/preferences`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// Next Up rules
	getNextUpRules(requestOptions?: RequestOptions): Promise<NextUpRules> {
		return this._get("/me/next-up/rules", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** `null` removes the days-back limit on saved progress. */
	setNextUpMaxAgeDays(maxAgeDays: NextUpMaxAgeBody["maxAgeDays"], requestOptions?: RequestOptions): Promise<NextUpMaxAgeResult> {
		return this._put("/me/next-up/rules", {
			body: { maxAgeDays },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
