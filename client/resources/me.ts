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
import type { IncludeQuery } from "@sdk/common/contract/filters";
import type { SeriesProgressResponse, UpNextQuery, UpNextResponse } from "@sdk/common/episode-navigation";
import type { FieldsQuery, SelectFields } from "@sdk/common/fields";
import type { HistoryExportQuery } from "@sdk/common/history-export";
import type { MediaFilePreferences, UpdateMediaFilePreferencesBody } from "@sdk/common/media-chapters";
import type { MetadataWithRelation } from "@sdk/common/metadata.types";
import type { NextUpMaxAgeBody, NextUpMaxAgeResult, NextUpRules } from "@sdk/common/next-up";
import type { WatchlistMembership } from "@sdk/common/operation-results";
import type { CursorPaginationQuery, PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import type {
	MetadataPlaybackProgressQuery,
	StreamPrefs,
	UpdatePlaybackProgress,
	WatchStateBulk,
	WatchStateBulkResult,
	WatchStateScope,
} from "@sdk/common/playback-progress.types";
import type { SeriesPreferences, UpdateSeriesPreferencesBody } from "@sdk/common/series-preferences";
import type {
	BatchSmartPlayResponse,
	ContinueWatchingQuery,
	ContinueWatchingResponse,
	MetadataPlaybackProgress,
	SmartPlayResponse,
} from "@sdk/common/stream";
import type { AddTitleHistoryEntry, TitleHistoryQuery, TitleHistoryResponse } from "@sdk/common/title-history.types";
import type { UpdateUserRatingRequest, UserRating, UserRatingFilters, UserRatingSorting } from "@sdk/common/user-ratings.types";
import type {
	CreateWatchedHistory,
	WatchedHistoryFilters,
	WatchedHistorySorting,
	WatchedHistoryWithRelations,
} from "@sdk/common/watched-history.types";
import type {
	HydratedWatchlistItem,
	Watchlist,
	WatchlistBulkResponse,
	WatchlistClearResponse,
	WatchlistCounts,
	WatchlistFilters,
	WatchlistSorting,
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

	revokeSession(sessionId: string): Promise<void> {
		return this._delete<void>(`/me/sessions/${this.segment(sessionId)}`);
	}

	/** Signs out every session except the current one. */
	revokeOtherSessions(): Promise<void> {
		return this._post<void>("/me/sessions/revoke-others", { body: undefined });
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
	pinContinueWatching(metadataId: string): Promise<void> {
		return this._put<void>(`/me/continue-watching/${this.segment(metadataId)}/pin`);
	}

	/** Removes a title from the active profile's Continue Watching pins. */
	unpinContinueWatching(metadataId: string): Promise<void> {
		return this._delete<void>(`/me/continue-watching/${this.segment(metadataId)}/pin`);
	}

	/** Removes a title from Continue Watching; resume positions are kept and playing the title again brings it back. */
	dismissContinueWatching(metadataId: string): Promise<void> {
		return this._delete<void>(`/me/continue-watching/${this.segment(metadataId)}`);
	}

	getPlaybackProgress<F extends string = string>(
		query: MetadataPlaybackProgressQuery<F>,
	): Promise<SelectFields<MetadataPlaybackProgress, F>> {
		return this._get("/me/playback-progress", { query });
	}

	updatePlaybackProgress(mediaFileId: string, body: UpdatePlaybackProgress): Promise<void> {
		return this._put<void>(`/me/playback-progress/${this.segment(mediaFileId)}`, { body });
	}

	/** `scope` defaults to `title` on the server: every file of the title, not just this one. */
	resetPlaybackProgress(mediaFileId: string, options?: { scope?: WatchStateScope | undefined }): Promise<void> {
		return this._delete<void>(`/me/playback-progress/${this.segment(mediaFileId)}`, {
			query: options?.scope ? { scope: options.scope } : undefined,
		});
	}

	setWatchStateBulk(body: WatchStateBulk): Promise<WatchStateBulkResult> {
		const path = body.watched ? "/me/watched-history/bulk-create" : "/me/watched-history/bulk-delete";

		return this._post(path, { body: { mediaFileIds: body.mediaFileIds } });
	}

	getStreamPrefs(mediaFileId: string): Promise<StreamPrefs> {
		return this._get(`/me/stream-prefs/${this.segment(mediaFileId)}`);
	}

	getPlaybackSuggestions(metadataId: string): Promise<SmartPlayResponse> {
		return this._get(`/me/playback-suggestions/${this.segment(metadataId)}`);
	}

	/** Batch smart-play suggestions + watchlist flags for card grids (up to 500 ids; a longer list is a 400). */
	getPlaybackSuggestionsBatch(metadataIds: string[]): Promise<BatchSmartPlayResponse> {
		return this._get("/me/playback-suggestions", { query: { metadataIds: metadataIds.join(",") } });
	}

	// Watchlist
	getWatchlist<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting,
	): Promise<PaginatedResponse<SelectFields<Watchlist, F>> & { counts?: WatchlistCounts }>;
	getWatchlist<F extends string = string>(
		query: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting & { hydrate: true },
	): Promise<PaginatedResponse<HydratedWatchlistItem> & { counts?: WatchlistCounts }>;
	getWatchlist<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & WatchlistFilters & WatchlistSorting & { hydrate?: boolean },
	): Promise<(PaginatedResponse<SelectFields<Watchlist, F>> | PaginatedResponse<HydratedWatchlistItem>) & { counts?: WatchlistCounts }> {
		return this._get("/me/watchlist", { query });
	}

	addToWatchlist(metadataId: string): Promise<void> {
		return this._put<void>(`/me/watchlist/${this.segment(metadataId)}`);
	}

	removeFromWatchlist(metadataId: string): Promise<void> {
		return this._delete<void>(`/me/watchlist/${this.segment(metadataId)}`);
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
		return this._get(`/me/watchlist/${this.segment(metadataId)}`);
	}

	/** Viewings of one title for the active profile, newest first, with its play counters. */
	getTitleHistory(metadataId: string, query?: TitleHistoryQuery): Promise<TitleHistoryResponse> {
		return this._get(`/me/title-history/${this.segment(metadataId)}`, { query });
	}

	/** Records a completed viewing; repeating the same day and media file is a no-op. */
	addTitleViewing(metadataId: string, body: AddTitleHistoryEntry): Promise<void> {
		return this._post<void>(`/me/title-history/${this.segment(metadataId)}`, { body });
	}

	// Watched History
	getWatchedHistory<F extends string = string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & WatchedHistoryFilters & WatchedHistorySorting,
	): Promise<PaginatedResponse<SelectFields<WatchedHistoryWithRelations, F>>> {
		return this._get("/me/watched-history", { query });
	}

	syncWatchedHistory(body: CreateWatchedHistory): Promise<void> {
		return this._post<void>("/me/watched-history", { body });
	}

	getInsights(range: InsightsRange): Promise<ProfileInsights> {
		return this._get("/me/insights", { query: { range } });
	}

	getWrapped(year?: number): Promise<WrappedInsights> {
		return this._get("/me/wrapped", { query: year ? { year } : undefined });
	}

	/** Removes one of the active profile's own viewing rows. */
	deleteWatchedHistoryEntry(historyId: string): Promise<void> {
		return this._delete<void>(`/me/watched-history/${this.segment(historyId)}`);
	}

	clearWatchedHistory(): Promise<void> {
		return this._delete<void>("/me/watched-history");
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
		query?: PaginationQuery & FieldsQuery<F> & UserRatingFilters & UserRatingSorting & IncludeQuery,
	): Promise<PaginatedResponse<SelectFields<UserRating, F> & { metadata?: SelectFields<MetadataWithRelation, F> }>> {
		return this._get("/me/ratings", { query });
	}

	/** Creates or replaces the active profile's rating; `rating` is the 0–2 bucket (0 = disliked, 1 = liked, 2 = loved). */
	rate(metadataId: string, body: UpdateUserRatingRequest): Promise<UserRating> {
		return this._put(`/me/ratings/${this.segment(metadataId)}`, { body });
	}

	deleteRating(metadataId: string): Promise<void> {
		return this._delete<void>(`/me/ratings/${this.segment(metadataId)}`);
	}

	/** Watched/total episode counts and the next and last watched episodes of a series. */
	getSeriesProgress(metadataId: string): Promise<SeriesProgressResponse> {
		return this._get(`/me/series/${this.segment(metadataId)}/progress`);
	}

	/** Next few episodes of a series in the effective order, with the active profile's Next Up rules applied. */
	getSeriesUpNext(metadataId: string, query?: UpNextQuery): Promise<UpNextResponse> {
		return this._get(`/me/series/${this.segment(metadataId)}/up-next`, { query });
	}

	// Series and media-file preferences
	getSeriesPreferences(metadataId: string): Promise<SeriesPreferences> {
		return this._get(`/me/series/${this.segment(metadataId)}/preferences`);
	}

	/** Merge-patch: send only the fields to change. `subtitleDelayMs: null` removes the series delay; `order.mode: "manual"` needs `episodeIds`. */
	updateSeriesPreferences(metadataId: string, body: UpdateSeriesPreferencesBody): Promise<SeriesPreferences> {
		return this._patch(`/me/series/${this.segment(metadataId)}/preferences`, { body });
	}

	getMediaFilePreferences(mediaFileId: string): Promise<MediaFilePreferences> {
		return this._get(`/me/media-files/${this.segment(mediaFileId)}/preferences`);
	}

	/** Merge-patch: `subtitleDelayMs: null` removes the file override so it falls back to its series. */
	updateMediaFilePreferences(mediaFileId: string, body: UpdateMediaFilePreferencesBody): Promise<MediaFilePreferences> {
		return this._patch(`/me/media-files/${this.segment(mediaFileId)}/preferences`, { body });
	}

	// Next Up rules
	getNextUpRules(): Promise<NextUpRules> {
		return this._get("/me/next-up/rules");
	}

	/** `null` removes the days-back limit on saved progress. */
	setNextUpMaxAgeDays(maxAgeDays: NextUpMaxAgeBody["maxAgeDays"]): Promise<NextUpMaxAgeResult> {
		return this._put("/me/next-up/rules", { body: { maxAgeDays } });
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
