import { t } from "elysia/type-system";
import { PlaybackSessionSchema } from "./playback-sessions";
import { ClampedInteger } from "./schema-utils";

/** Fields shared by an up-next item, a season-boundary neighbor and a progress summary. */
export const EpisodeSummarySchema = t.Object(
	{
		episodeId: t.String(),
		mediaFileId: t.Nullable(t.String()),
		title: t.Nullable(t.String()),
		seasonNumber: t.Integer(),
		episodeNumber: t.Integer(),
		available: t.Boolean(),
		resumePositionSeconds: t.Nullable(t.Number({ minimum: 0 })),
	},
	{ $id: "EpisodeSummary" },
);

export type EpisodeSummary = typeof EpisodeSummarySchema.static;

export const UpNextReasonSchema = t.Union([t.Literal("resume"), t.Literal("unwatched"), t.Literal("next_episode"), t.Literal("rewatch")], {
	$id: "UpNextReason",
});

export type UpNextReason = typeof UpNextReasonSchema.static;

/** Next Up shows 3–5 episodes; a request outside that range is clamped. */
export const UpNextQuerySchema = t.Object({ limit: t.Optional(ClampedInteger(3, 5, 5)) }, { $id: "UpNextQuery" });

export type UpNextQuery = typeof UpNextQuerySchema.static;

export const UpNextResponseSchema = t.Object(
	{
		data: t.Array(t.Composite([EpisodeSummarySchema, t.Object({ reason: UpNextReasonSchema })])),
	},
	{ $id: "UpNextResponse" },
);

export type UpNextResponse = typeof UpNextResponseSchema.static;

/** The player's "X of N" position, cached with the idempotent session creation result. */
export const SessionQueueSchema = t.Object(
	{
		position: t.Integer({ minimum: 1 }),
		total: t.Integer({ minimum: 1 }),
	},
	{ $id: "SessionQueue" },
);

export type SessionQueue = typeof SessionQueueSchema.static;

export const SessionQueueResponseSchema = t.Composite([PlaybackSessionSchema, t.Object({ queue: SessionQueueSchema })], {
	$id: "SessionQueueResponse",
});

export type SessionQueueResponse = typeof SessionQueueResponseSchema.static;

export const EpisodeNeighborsResponseSchema = t.Object(
	{
		metadataId: t.String(),
		episodeId: t.String(),
		previous: t.Nullable(EpisodeSummarySchema),
		next: t.Nullable(EpisodeSummarySchema),
	},
	{ $id: "EpisodeNeighborsResponse" },
);

export type EpisodeNeighborsResponse = typeof EpisodeNeighborsResponseSchema.static;

export const SeriesProgressResponseSchema = t.Object(
	{
		metadataId: t.String(),
		watched: t.Integer({ minimum: 0 }),
		total: t.Integer({ minimum: 0 }),
		percent: t.Integer({ minimum: 0, maximum: 100 }),
		nextEpisode: t.Nullable(EpisodeSummarySchema),
		lastWatchedEpisode: t.Nullable(EpisodeSummarySchema),
	},
	{ $id: "SeriesProgressResponse" },
);

export type SeriesProgressResponse = typeof SeriesProgressResponseSchema.static;
