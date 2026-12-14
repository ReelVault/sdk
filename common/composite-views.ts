import { EpisodeWithRelationsSchema } from "@sdk/common/episode.types";
import { MediaFileWithRelationSchema } from "@sdk/common/media-file.types";
import { MetadataSchema } from "@sdk/common/metadata.types";
import { ResourceActionsSchema } from "./contract/actions";
import { MediaChapterListSchema, SegmentDecisionSchema, SegmentModesSchema, SubtitleDelayMsSchema } from "./media-chapters";
import { MediaMarkerSchema } from "./media-markers";
import { t } from "./schema-t";
import { PlaybackProgressItemSchema, SmartPlaySuggestionSchema } from "./stream";
import { SubtitleSchema } from "./subtitles";

export const PlaybackViewResponseEffectivePreferencesSchema = t.Object(
	{
		maxStreamingBitrateKbps: t.Nullable(t.Integer({ minimum: 0 })),
		hdrMode: t.Union([t.Literal("auto"), t.Literal("toneMapToSdr")]),
	},
	{ $id: "PlaybackViewResponseEffectivePreferences" },
);

export type PlaybackViewResponseEffectivePreferences = typeof PlaybackViewResponseEffectivePreferencesSchema.static;

/**
 * Composite view for full player initialisation. The core — always returned — is
 * the media file, its title (`metadata`) and the effective preferences. Every
 * other section is opt-in via `include` (see `PlaybackViewQuery`); an unknown
 * section name is refused with `400 validation.invalid_include`.
 */
export const PlaybackViewResponseSchema = t.Object(
	{
		// Full rows, not projections — the player UI works on the strict shapes
		// and the core always carries the complete file, title and episode.
		mediaFile: MediaFileWithRelationSchema,
		metadata: MetadataSchema,
		episode: t.Optional(t.Nullable(EpisodeWithRelationsSchema)),
		markers: t.Optional(t.Array(MediaMarkerSchema)),
		subtitles: t.Optional(t.Array(SubtitleSchema)),
		progress: t.Optional(t.Nullable(PlaybackProgressItemSchema)),
		nextEpisode: t.Optional(t.Nullable(SmartPlaySuggestionSchema)),
		/** Limits the profile's streams run under: the lowest of the profile and server bitrate caps (null when neither is set) and the HDR mode. */
		effectivePreferences: PlaybackViewResponseEffectivePreferencesSchema,
		/** Server-owned policy for the actions the player may offer; absent means no actions are offered. */
		actions: t.Optional(ResourceActionsSchema),
		/** Container chapters, absent when the file has none. */
		chapters: t.Optional(MediaChapterListSchema),
		/** Saved subtitle shift in milliseconds; the player applies it on start. */
		subtitleDelayMs: t.Optional(SubtitleDelayMsSchema),
		/** Segment skip decisions and the profile's per-type modes. */
		segments: t.Optional(t.Array(SegmentDecisionSchema)),
		segmentModes: t.Optional(SegmentModesSchema),
	},
	{ $id: "PlaybackViewResponse" },
);

export type PlaybackViewResponse = typeof PlaybackViewResponseSchema.static;

/**
 * Optional sections of the playback view. The core — `mediaFile`, `metadata`
 * and `effectivePreferences` — is always returned; each section above is
 * computed only when named here.
 */
export type PlaybackViewSection =
	| "episode"
	| "markers"
	| "subtitles"
	| "progress"
	| "nextEpisode"
	| "actions"
	| "chapters"
	| "subtitleDelayMs"
	| "segments"
	| "segmentModes";

/**
 * Query of `GET /playback-sessions/view/:mediaFileId`. `include` names the
 * optional sections to add to the core; omitting it returns the core only.
 * An unknown section name is refused with `400 validation.invalid_include`.
 */
export interface PlaybackViewQuery {
	include?: PlaybackViewSection[] | undefined;
}
