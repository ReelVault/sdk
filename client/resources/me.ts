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
import type { Page } from "@sdk/common/contract/page";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type { SeriesProgressResponse, UpNextQuery, UpNextResponse } from "@sdk/common/episode-navigation";
import type { HistoryExportQuery } from "@sdk/common/history-export";
import type { MediaFilePreferences, UpdateMediaFilePreferencesBody } from "@sdk/common/media-chapters";
import type { MetadataWithRelation } from "@sdk/common/metadata.types";
import type { NextUpMaxAgeBody, NextUpMaxAgeResult, NextUpRules } from "@sdk/common/next-up";
import type {
	MetadataPlaybackProgressItem,
	MetadataPlaybackProgressQuery,
	UpdatePlaybackProgress,
	WatchStateBulkResult,
	WatchStateScope,
} from "@sdk/common/playback-progress.types";
import type { SeriesPreferences, UpdateSeriesPreferencesBody } from "@sdk/common/series-preferences";
import type {
	BatchSmartPlayResponse,
	ContinueWatchingQuery,
	ContinueWatchingResponse,
	SmartPlayResponse,
	UpdateContinueWatchingState,
} from "@sdk/common/stream";
import type { AddTitleHistoryEntry, TitleHistoryQuery, TitleHistoryResponse } from "@sdk/common/title-history.types";
import type {
	UpdateUserRatingRequest,
	UserRating,
	UserRatingFilters,
	UserRatingInclude,
	UserRatingSorting,
} from "@sdk/common/user-ratings.types";
import type { CreateWatchedHistory, WatchedHistoryListItem, WatchedHistoryListQuery } from "@sdk/common/watched-history.types";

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
		return this._get("/me", { requestOptions });
	}

	/** The permissions and capability decisions the server enforces for the active profile. */
	getPermissions(requestOptions?: RequestOptions): Promise<MePermissions> {
		return this._get("/me/permissions", {
			requestOptions,
		});
	}

	listSessions(query?: PaginationQuery, requestOptions?: RequestOptions): Promise<ActiveSessionsResponse> {
		return this._get("/me/sessions", {
			query,
			requestOptions,
		});
	}

	revokeSession(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/sessions/${this.segment(sessionId)}`, {
			requestOptions,
		});
	}

	/** Signs out every session except the current one. */
	revokeOtherSessions(requestOptions?: RequestOptions): Promise<void> {
		return this._post<void>("/me/sessions/revoke-others", {
			body: undefined,
			requestOptions,
		});
	}

	/** Revokes every other session and keeps the current one signed in. */
	changePassword(body: ChangePasswordRequest, requestOptions?: RequestOptions): Promise<ChangePasswordResponse> {
		return this._put("/me/password", {
			body,
			requestOptions,
		});
	}

	/** Whether two-factor is on and how many backup codes are left. */
	getTwoFactor(requestOptions?: RequestOptions): Promise<TwoFactorStatus> {
		return this._get("/me/two-factor", {
			requestOptions,
		});
	}

	startTwoFactor(password: string, requestOptions?: RequestOptions): Promise<TwoFactorEnrollment> {
		return this._post("/me/two-factor", {
			body: { password },
			requestOptions,
		});
	}

	/** Turns two-factor on with a 6-digit authenticator code. */
	confirmTwoFactor(body: TwoFactorConfirmRequest, requestOptions?: RequestOptions): Promise<TwoFactorSignInResponse> {
		return this._post("/me/two-factor/confirm", {
			body,
			requestOptions,
		});
	}

	disableTwoFactor(password: string, requestOptions?: RequestOptions): Promise<TwoFactorDisableResponse> {
		return this._post("/me/two-factor/disable", {
			body: { password },
			requestOptions,
		});
	}

	regenerateBackupCodes(password: string, requestOptions?: RequestOptions): Promise<TwoFactorBackupCodes> {
		return this._post("/me/two-factor/backup-codes", {
			body: { password },
			requestOptions,
		});
	}

	/** The page ids the active profile may open. */
	getNavigation(requestOptions?: RequestOptions): Promise<MeNavigation> {
		return this._get("/me/navigation", {
			requestOptions,
		});
	}

	// Playback & Progress
	/** Sorting and paused-title visibility are resolved by the server; an omitted `limit` asks for the server's default page size. */
	listContinueWatching(query?: ContinueWatchingQuery, requestOptions?: RequestOptions): Promise<ContinueWatchingResponse> {
		return this._get("/me/continue-watching", {
			query,
			requestOptions,
		});
	}

	/**
	 * Hides (`dismissed: true`) or restores (`dismissed: false`) a title in Continue Watching, or sets
	 * its pin (`pinned`); at least one field is required. Resume positions are kept and playing the
	 * title again brings a hidden title back.
	 */
	updateContinueWatchingState(metadataId: string, state: UpdateContinueWatchingState, requestOptions?: RequestOptions): Promise<void> {
		return this._patch<void>(`/me/continue-watching/${this.segment(metadataId)}`, {
			body: state,
			requestOptions,
		});
	}

	/** Removes a title from Continue Watching; resume positions are kept and playing it again restores it. */
	deleteContinueWatching(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/continue-watching/${this.segment(metadataId)}`, {
			requestOptions,
		});
	}

	/** Pins a title to the top of Continue Watching for the active profile. */
	pinContinueWatching(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/me/continue-watching/${this.segment(metadataId)}/pin`, {
			requestOptions,
		});
	}

	/** Removes a title from the active profile's Continue Watching pins. */
	unpinContinueWatching(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/continue-watching/${this.segment(metadataId)}/pin`, {
			requestOptions,
		});
	}

	getPlaybackProgress<F extends string = string>(
		query: MetadataPlaybackProgressQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<MetadataPlaybackProgressItem, F>> {
		return this._get("/me/playback-progress", {
			query,
			requestOptions,
		});
	}

	updatePlaybackProgress(mediaFileId: string, body: UpdatePlaybackProgress, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/me/playback-progress/${this.segment(mediaFileId)}`, {
			body,
			requestOptions,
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
			requestOptions,
		});
	}

	/** Marks several media files watched for the active profile; each file reports its own outcome. */
	bulkCreateWatchedHistory(ids: string[], requestOptions?: RequestOptions): Promise<WatchStateBulkResult> {
		return this._post("/me/watched-history/bulk-create", {
			body: { ids },
			requestOptions,
		});
	}

	/** Removes several media files from the active profile's watched history; each file reports its own outcome. */
	bulkDeleteWatchedHistory(ids: string[], requestOptions?: RequestOptions): Promise<WatchStateBulkResult> {
		return this._post("/me/watched-history/bulk-delete", {
			body: { ids },
			requestOptions,
		});
	}

	getPlaybackSuggestions(metadataId: string, requestOptions?: RequestOptions): Promise<SmartPlayResponse> {
		return this._get(`/me/playback-suggestions/${this.segment(metadataId)}`, {
			requestOptions,
		});
	}

	/** Batch smart-play suggestions for card grids (up to 500 ids; a longer list is a 400). */
	getPlaybackSuggestionsBatch(metadataIds: string[], requestOptions?: RequestOptions): Promise<BatchSmartPlayResponse> {
		return this._get("/me/playback-suggestions", {
			query: { metadataIds: metadataIds.join(",") },
			requestOptions,
		});
	}

	/** Viewings of one title for the active profile, newest first, with its play counters. */
	listTitleHistory(metadataId: string, query?: TitleHistoryQuery, requestOptions?: RequestOptions): Promise<TitleHistoryResponse> {
		return this._get(`/me/title-history/${this.segment(metadataId)}`, {
			query,
			requestOptions,
		});
	}

	/** Records a completed viewing; repeating the same day and media file is a no-op. */
	addTitleViewing(metadataId: string, body: AddTitleHistoryEntry, requestOptions?: RequestOptions): Promise<void> {
		return this._post<void>(`/me/title-history/${this.segment(metadataId)}`, {
			body,
			requestOptions,
		});
	}

	// Watched History
	listWatchedHistory<F extends string = string>(
		query?: WatchedHistoryListQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<WatchedHistoryListItem, F>>> {
		return this._get("/me/watched-history", {
			query,
			requestOptions,
		});
	}

	syncWatchedHistory(body: CreateWatchedHistory, requestOptions?: RequestOptions): Promise<void> {
		return this._post<void>("/me/watched-history", {
			body,
			requestOptions,
		});
	}

	getInsights(range: InsightsRange, requestOptions?: RequestOptions): Promise<ProfileInsights> {
		return this._get("/me/insights", {
			query: { range },
			requestOptions,
		});
	}

	getWrapped(year?: number, requestOptions?: RequestOptions): Promise<WrappedInsights> {
		return this._get("/me/wrapped", {
			query: year ? { year } : undefined,
			requestOptions,
		});
	}

	/** Removes one of the active profile's own viewing rows. */
	deleteWatchedHistoryEntry(historyId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/watched-history/${this.segment(historyId)}`, {
			requestOptions,
		});
	}

	clearWatchedHistory(requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>("/me/watched-history", {
			requestOptions,
		});
	}

	/** Streams the active profile's history as raw bytes with the download's headers. */
	async exportHistory(query?: HistoryExportQuery, requestOptions?: RequestOptions): Promise<HistoryExport> {
		const response = await this._requestRaw("/me/watched-history/export", {
			query,
			requestOptions,
		});
		const format = query?.format ?? "csv";

		return {
			data: new Uint8Array(await response.arrayBuffer()),
			contentType: response.headers.get("content-type") ?? "",
			filename: parseDownloadFilename(response.headers.get("content-disposition")) ?? `watch-history.${format}`,
		};
	}

	// User Ratings
	listRatings<F extends string = string>(
		query?: PaginationQuery & FieldsQuery<F> & UserRatingFilters & UserRatingSorting & { include?: UserRatingInclude[] | undefined },
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<UserRating, F> & { metadata?: SelectFields<MetadataWithRelation, F> }>> {
		return this._get("/me/ratings", {
			query,
			requestOptions,
		});
	}

	/** Creates or replaces the active profile's rating; `rating` is the 0–2 bucket (0 = disliked, 1 = liked, 2 = loved). */
	rate(metadataId: string, body: UpdateUserRatingRequest, requestOptions?: RequestOptions): Promise<UserRating> {
		return this._put(`/me/ratings/${this.segment(metadataId)}`, {
			body,
			requestOptions,
		});
	}

	deleteRating(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/ratings/${this.segment(metadataId)}`, {
			requestOptions,
		});
	}

	/** Watched/total episode counts and the next and last watched episodes of a series. */
	getSeriesProgress(metadataId: string, requestOptions?: RequestOptions): Promise<SeriesProgressResponse> {
		return this._get(`/me/series/${this.segment(metadataId)}/progress`, {
			requestOptions,
		});
	}

	/** Next few episodes of a series in the effective order, with the active profile's Next Up rules applied. */
	getSeriesUpNext(metadataId: string, query?: UpNextQuery, requestOptions?: RequestOptions): Promise<UpNextResponse> {
		return this._get(`/me/series/${this.segment(metadataId)}/up-next`, {
			query,
			requestOptions,
		});
	}

	// Series and media-file preferences
	getSeriesPreferences(metadataId: string, requestOptions?: RequestOptions): Promise<SeriesPreferences> {
		return this._get(`/me/series/${this.segment(metadataId)}/preferences`, {
			requestOptions,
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
			requestOptions,
		});
	}

	getMediaFilePreferences(mediaFileId: string, requestOptions?: RequestOptions): Promise<MediaFilePreferences> {
		return this._get(`/me/media-files/${this.segment(mediaFileId)}/preferences`, {
			requestOptions,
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
			requestOptions,
		});
	}

	// Next Up rules
	getNextUpRules(requestOptions?: RequestOptions): Promise<NextUpRules> {
		return this._get("/me/next-up/rules", {
			requestOptions,
		});
	}

	/** `null` removes the days-back limit on saved progress. */
	updateNextUpMaxAgeDays(maxAgeDays: NextUpMaxAgeBody["maxAgeDays"], requestOptions?: RequestOptions): Promise<NextUpMaxAgeResult> {
		return this._put("/me/next-up/rules", {
			body: { maxAgeDays },
			requestOptions,
		});
	}
}
