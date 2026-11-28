import type {
	BatchSmartPlayResponse,
	ContinueWatchingResponse,
	HydratedWatchlistItem,
	InsightsRange,
	MetadataPlaybackProgress,
	ProfileInsights,
	SessionResponse,
	SmartPlayResponse,
	WrappedInsights,
} from "@sdk/common";
import type { FieldsQuery, SelectFields } from "@sdk/common/fields";
import type { CursorPaginatedResponse, CursorPaginationQuery, PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import type {
	StreamPrefs,
	UpdatePlaybackProgress,
	WatchStateBulk,
	WatchStateBulkResult,
	WatchStateScope,
	WatchStatusesResponse,
} from "@sdk/common/playback-progress.types";
import type { CreateUserRatingRequest, UserRating, UserRatingFilters, UserRatingSorting } from "@sdk/common/user-ratings.types";
import type { CreateWatchedHistory, WatchedHistoryWithRelations } from "@sdk/common/watched-history.types";
import type {
	Watchlist,
	WatchlistBulkBody,
	WatchlistBulkResponse,
	WatchlistClearResponse,
	WatchlistFilters,
	WatchlistSorting,
	WatchlistStatusesResponse,
} from "@sdk/common/watchlist.types";
import { BaseResource } from "../core/base-client";

export class MeClient extends BaseResource {
	// Account & Session
	get(): Promise<SessionResponse> {
		return this._get("/me");
	}

	// Playback & Progress
	getContinueWatching(limit = 12): Promise<ContinueWatchingResponse> {
		return this._get("/me/continue-watching", { query: { limit } });
	}

	/** Removes a title from Continue Watching; resume positions are kept and playing the title again brings it back. */
	dismissContinueWatching(metadataId: string): Promise<{ success: true }> {
		return this._delete(`/me/continue-watching/${metadataId}`);
	}

	getPlaybackProgress(metadataId: string): Promise<MetadataPlaybackProgress> {
		return this._get(`/me/playback-progress/${metadataId}`);
	}

	updatePlaybackProgress(mediaFileId: string, body: UpdatePlaybackProgress): Promise<{ success: true }> {
		return this._put(`/me/media-files/${mediaFileId}/playback-progress`, { body });
	}

	/** `scope` defaults to `title` on the server: every file of the title, not just this one. */
	resetPlaybackProgress(mediaFileId: string, options?: { scope?: WatchStateScope | undefined }): Promise<{ success: true }> {
		return this._delete(`/me/media-files/${mediaFileId}/playback-progress`, {
			query: options?.scope ? { scope: options.scope } : undefined,
		});
	}

	setWatchStateBulk(body: WatchStateBulk): Promise<WatchStateBulkResult> {
		return this._post("/me/watch-state/bulk", { body });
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

	addToWatchlist(metadataId: string): Promise<{ success: boolean }> {
		return this._post("/me/watchlist", { body: { metadataId } });
	}

	removeFromWatchlist(metadataId: string): Promise<{ success: boolean }> {
		return this._delete(`/me/watchlist/${metadataId}`);
	}

	/** Adds and removes several titles of the active profile in one request. */
	bulkUpdateWatchlist(body: WatchlistBulkBody): Promise<WatchlistBulkResponse> {
		return this._post("/me/watchlist/bulk", { body });
	}

	/** Removes every title from the watchlist of the active profile. */
	clearWatchlist(): Promise<WatchlistClearResponse> {
		return this._delete("/me/watchlist");
	}

	isInWatchlist(metadataId: string): Promise<{ inWatchlist: boolean }> {
		return this._get(`/me/watchlist/${metadataId}`);
	}

	getWatchlistStatuses(metadataIds: string[]): Promise<WatchlistStatusesResponse> {
		return this._get("/me/watchlist/statuses", { query: { ids: metadataIds.join(",") } });
	}

	/** Batch watched / in-progress / unwatched state of titles for the active profile (up to 500 ids). */
	getWatchStatuses(metadataIds: string[]): Promise<WatchStatusesResponse> {
		return this._get("/me/watch-statuses", { query: { ids: metadataIds.join(",") } });
	}

	toggleWatchlist(metadataId: string): Promise<{ added: boolean }> {
		return this._post("/me/watchlist/toggle", { body: { metadataId } });
	}

	// Watched History
	getWatchedHistory(query?: CursorPaginationQuery): Promise<CursorPaginatedResponse<WatchedHistoryWithRelations>> {
		return this._get("/me/watched-history", { query });
	}

	syncWatchedHistory(body: CreateWatchedHistory): Promise<{ success: true }> {
		return this._post("/me/watched-history", { body });
	}

	getInsights(range: InsightsRange): Promise<ProfileInsights> {
		return this._get("/me/watched-history/insights", { query: { range } });
	}

	getWrapped(year?: number): Promise<WrappedInsights> {
		return this._get("/me/watched-history/wrapped", { query: year ? { year } : undefined });
	}

	isWatched(metadataId: string): Promise<{ watched: boolean }> {
		return this._get(`/me/watched-history/${metadataId}/watched`);
	}

	clearWatchedHistory(): Promise<{ success: true }> {
		return this._delete("/me/watched-history");
	}

	// User Ratings
	getRatings<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & UserRatingFilters & UserRatingSorting,
	): Promise<PaginatedResponse<SelectFields<UserRating, F>>> {
		return this._get("/me/ratings", { query });
	}

	rate(body: CreateUserRatingRequest): Promise<UserRating> {
		return this._post("/me/ratings", { body });
	}

	deleteRating(metadataId: string): Promise<{ success: boolean }> {
		return this._delete(`/me/ratings/${metadataId}`);
	}
}
