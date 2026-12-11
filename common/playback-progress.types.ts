import { PlaybackStatusSchema } from "@sdk/common/stream";
import { t } from "elysia";

export interface UpdatePlaybackProgress {
	/** Raw playback position — the server normalizes null/undefined/non-finite to 0 and clamps to duration. */
	position?: number | null | undefined;
	audioStreamIndex?: number | null | undefined;
	subtitleId?: string | null | undefined;
	/**
	 * Languages of the tracks the user picked (null = cleared / subtitles
	 * off). Stored per title/series so the next episode starts the same way.
	 */
	audioLanguage?: string | null | undefined;
	subtitleLanguage?: string | null | undefined;
}

/** Request body of `PUT /me/media-files/:mediaFileId/playback-progress`. */
export const UpdatePlaybackProgressSchema = t.Object(
	{
		// Server normalizes missing/null/non-finite positions to 0 and clamps to
		// the file duration — clients send the raw playback position.
		position: t.Optional(t.Nullable(t.Number({ minimum: 0 }))),
		audioStreamIndex: t.Optional(t.Nullable(t.Integer({ minimum: 0 }))),
		subtitleId: t.Optional(t.Nullable(t.String())),
		// Language-level choices carried over to the whole title/series.
		audioLanguage: t.Optional(t.Nullable(t.String())),
		subtitleLanguage: t.Optional(t.Nullable(t.String())),
	},
	{ $id: "UpdatePlaybackProgress" },
);

/**
 * What a reset of playback progress covers: only the given file (`file`), or every
 * file of its title (`title` — all versions of a movie, all episodes of a series).
 */
export const WatchStateScopeSchema = t.Union([t.Literal("file"), t.Literal("title")], { $id: "WatchStateScope" });

export type WatchStateScope = typeof WatchStateScopeSchema.static;

/** Request body of `POST /me/watched-history/bulk-create` (mark watched) and `/bulk-delete` (mark unwatched). */
export const WatchStateBulkIdsSchema = t.Object(
	{
		mediaFileIds: t.Array(t.String({ minLength: 1, maxLength: 128 }), { minItems: 1, maxItems: 500 }),
	},
	{ $id: "WatchStateBulkIds" },
);

export type WatchStateBulkIds = typeof WatchStateBulkIdsSchema.static;

/** Input of `setWatchStateBulk`: the ids plus the direction of the change. */
export type WatchStateBulk = WatchStateBulkIds & { watched: boolean };

export const WatchStateBulkResultSchema = t.Object(
	{
		updated: t.Integer({ minimum: 0 }),
	},
	{ $id: "WatchStateBulkResult" },
);

export type WatchStateBulkResult = typeof WatchStateBulkResultSchema.static;

/**
 * One row of the batch watch-status check (`GET /me/watch-statuses`). A series is
 * `watched` only when every regular episode with a file is watched. `progressPercent`
 * (0–100) is set only while `in_progress`: the playhead of a movie, the share of
 * watched episodes of a series.
 */
export const WatchStatusSchema = t.Object(
	{
		metadataId: t.String(),
		status: PlaybackStatusSchema,
		progressPercent: t.Nullable(t.Integer({ minimum: 0, maximum: 100 })),
	},
	{ $id: "WatchStatus" },
);

export type WatchStatus = typeof WatchStatusSchema.static;

export const WatchStatusesResponseSchema = t.Object(
	{
		statuses: t.Array(WatchStatusSchema),
	},
	{ $id: "WatchStatusesResponse" },
);

export type WatchStatusesResponse = typeof WatchStatusesResponseSchema.static;

/** Response body of `GET /me/stream-prefs/:mediaFileId`: per-title/series language preferences resolved for a media file. */
export const StreamPrefsSchema = t.Object(
	{
		audioLanguage: t.Nullable(t.String()),
		subtitleLanguage: t.Nullable(t.String()),
	},
	{ $id: "StreamPrefs" },
);

export type StreamPrefs = typeof StreamPrefsSchema.static;
