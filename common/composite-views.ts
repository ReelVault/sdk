import { EpisodeSchema, EpisodeWithRelationsSchema } from "@sdk/common/episode.types";
import { MediaFileSchema, MediaFileWithRelationSchema } from "@sdk/common/media-file.types";
import { MetadataSchema, MetadataWithRelationSchema } from "@sdk/common/metadata.types";
import { SeasonSchema } from "@sdk/common/season.types";
import { t } from "elysia";
import { ProjectedResponseSchema } from "./api";
import { ResourceActionsSchema } from "./contract/actions";
import { MediaMarkerSchema } from "./media-markers";
import { MetadataPlaybackProgressSchema, PlaybackProgressItemSchema, SmartPlaySuggestionSchema } from "./stream";
import { SubtitleSchema } from "./subtitles";

export const SeasonWithEpisodesSchema = t.Composite([
	SeasonSchema,
	t.Object({
		episodes: t.Array(EpisodeWithRelationsSchema),
	}),
]);

export type SeasonWithEpisodes = typeof SeasonWithEpisodesSchema.static;

/**
 * Composite View for Full Player Initialisation
 */
export const PlaybackViewResponseSchema = t.Object({
	// Full row, not a projection — the player UI works on the strict shape and
	// the view service always returns the complete aggregate.
	mediaFile: MediaFileWithRelationSchema,
	metadata: ProjectedResponseSchema(MetadataSchema),
	episode: t.Nullable(ProjectedResponseSchema(EpisodeSchema)),
	markers: t.Array(MediaMarkerSchema),
	subtitles: t.Array(SubtitleSchema),
	progress: t.Nullable(PlaybackProgressItemSchema),
	nextEpisode: t.Nullable(SmartPlaySuggestionSchema),
	/** Limits the profile's streams run under: the lowest of the profile and server bitrate caps (null when neither is set) and the HDR mode. */
	effectivePreferences: t.Object({
		maxStreamingBitrateKbps: t.Nullable(t.Integer({ minimum: 0 })),
		hdrMode: t.Union([t.Literal("auto"), t.Literal("toneMapToSdr")]),
	}),
	/** Server-owned policy for the actions the player may offer; absent means no actions are offered. */
	actions: t.Optional(ResourceActionsSchema),
});

export type PlaybackViewResponse = typeof PlaybackViewResponseSchema.static;

/**
 * Composite View for Movie / TV Show Details Screen
 */
// Full rows, not field projections — the details service always returns the
// complete aggregate, so every field is required in the contract.
export const MetadataDetailsViewResponseSchema = t.Object({
	metadata: MetadataWithRelationSchema,
	mediaFiles: t.Array(MediaFileSchema),
	seasons: t.Array(SeasonWithEpisodesSchema),
	userState: t.Object({
		inWatchlist: t.Boolean(),
		/** Like/dislike bucket (0–2). `ratingValue` carries the precise 0–10 score when the server sends it. */
		rating: t.Nullable(t.Number()),
		ratingValue: t.Optional(t.Nullable(t.Number({ minimum: 0, maximum: 10 }))),
		isWatched: t.Boolean(),
		progress: t.Nullable(MetadataPlaybackProgressSchema),
	}),
	// Server-resolved smart play (resume/next episode) for this title.
	smartPlay: t.Nullable(SmartPlaySuggestionSchema),
	/** Server-owned policy for this title; `userState` already carries the facts, so state is not duplicated here. */
	actions: t.Optional(ResourceActionsSchema),
});

export type MetadataDetailsViewResponse = typeof MetadataDetailsViewResponseSchema.static;
