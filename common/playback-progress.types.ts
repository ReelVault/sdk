import type { FieldsQuery } from "./contract/fields";
import { t } from "./schema-t";

export const PlaybackProgressItemSchema = t.Object(
	{
		mediaFileId: t.String(),
		position: t.Number({ minimum: 0 }),
		duration: t.Number({ minimum: 0 }),
		completed: t.Boolean(),
		audioStreamIndex: t.Optional(t.Union([t.Nullable(t.Integer({ minimum: 0 })), t.Undefined()])),
		subtitleId: t.Optional(t.Union([t.Nullable(t.String()), t.Undefined()])),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "PlaybackProgressItem" },
);

export type PlaybackProgressItem = typeof PlaybackProgressItemSchema.static;

export const PlaybackStatusSchema = t.Union([t.Literal("unwatched"), t.Literal("in_progress"), t.Literal("watched")], {
	$id: "PlaybackStatus",
});

export const PlaybackItemStatusSchema = t.Object(
	{
		status: PlaybackStatusSchema,
		progress: t.Nullable(PlaybackProgressItemSchema),
	},
	{ $id: "PlaybackItemStatus" },
);

export type PlaybackItemStatus = typeof PlaybackItemStatusSchema.static;

export const MetadataPlaybackProgressSchema = t.Composite(
	[
		PlaybackItemStatusSchema,
		t.Object({
			// Per-media-file playback status (watched/in_progress/unwatched + progress)
			// for every file of this title, resolved server-side so clients don't
			// re-derive it from the episodes map.
			fileProgress: t.Record(t.String(), PlaybackItemStatusSchema),
			completedEpisodes: t.Integer({ minimum: 0 }),
			totalEpisodes: t.Integer({ minimum: 0 }),
			episodes: t.Record(t.String(), PlaybackItemStatusSchema),
		}),
	],
	{ $id: "MetadataPlaybackProgress" },
);

export type MetadataPlaybackProgress = typeof MetadataPlaybackProgressSchema.static;

/** The `include` values `GET /me/playback-progress` accepts; every relation is off by default. */
export type MetadataPlaybackProgressInclude = "fileProgress" | "episodes";

/**
 * `GET /me/playback-progress` aggregate: the title status and episode counts
 * always, and each per-file or per-episode record only when its `include`
 * value was requested.
 */
export const MetadataPlaybackProgressItemSchema = t.Composite(
	[
		PlaybackItemStatusSchema,
		t.Object({
			completedEpisodes: t.Integer({ minimum: 0 }),
			totalEpisodes: t.Integer({ minimum: 0 }),
			fileProgress: t.Optional(t.Record(t.String(), PlaybackItemStatusSchema)),
			episodes: t.Optional(t.Record(t.String(), PlaybackItemStatusSchema)),
		}),
	],
	{ $id: "MetadataPlaybackProgressItem" },
);

export type MetadataPlaybackProgressItem = typeof MetadataPlaybackProgressItemSchema.static;

/** Query of `GET /me/playback-progress`: `fields` projects the aggregate, `metadataId` names the title, `include` opts into the per-file or per-episode records. */
export type MetadataPlaybackProgressQuery<F extends string = string> = FieldsQuery<F> & {
	metadataId: string;
	include?: MetadataPlaybackProgressInclude[] | undefined;
};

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
 * The watch status of one title. A series is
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

/** Response body of `GET /me/stream-prefs/:mediaFileId`: per-title/series language preferences resolved for a media file. */
export const StreamPrefsSchema = t.Object(
	{
		audioLanguage: t.Nullable(t.String()),
		subtitleLanguage: t.Nullable(t.String()),
	},
	{ $id: "StreamPrefs" },
);

export type StreamPrefs = typeof StreamPrefsSchema.static;
