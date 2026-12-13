import { EpisodeSchema, EpisodeWithRelationsSchema } from "@sdk/common/episode.types";
import { MediaFileSchema, MediaFileWithRelationSchema } from "@sdk/common/media-file.types";
import { MetadataSchema, type MetadataWithRelation, MetadataWithRelationSchema } from "@sdk/common/metadata.types";
import { SeasonSchema } from "@sdk/common/season.types";
import { t } from "elysia";
import { ProjectedResponseSchema } from "./api";
import type { CollectionWithRelations } from "./collection.types";
import { ResourceActionsSchema } from "./contract/actions";
import type { SelectFields } from "./fields";
import { MediaChapterListSchema, SegmentDecisionSchema, SegmentModesSchema, SubtitleDelayMsSchema } from "./media-chapters";
import { MediaMarkerSchema } from "./media-markers";
import { MetadataPlaybackProgressSchema, PlaybackProgressItemSchema, SmartPlaySuggestionSchema } from "./stream";
import { SubtitleSchema } from "./subtitles";

export const SeasonWithEpisodesSchema = t.Composite(
	[
		SeasonSchema,
		t.Object({
			episodes: t.Array(EpisodeWithRelationsSchema),
		}),
	],
	{ $id: "SeasonWithEpisodes" },
);

export type SeasonWithEpisodes = typeof SeasonWithEpisodesSchema.static;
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
		// Full row, not a projection — the player UI works on the strict shape and
		// the core always carries the complete file.
		mediaFile: MediaFileWithRelationSchema,
		metadata: ProjectedResponseSchema(MetadataSchema),
		episode: t.Optional(t.Nullable(ProjectedResponseSchema(EpisodeSchema))),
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
export const MetadataDetailsViewResponseUserStateSchema = t.Object(
	{
		inWatchlist: t.Boolean(),
		/** Like/dislike bucket (0–2). `ratingValue` carries the precise 0–10 score when the server sends it. */
		rating: t.Nullable(t.Number()),
		ratingValue: t.Optional(t.Nullable(t.Number({ minimum: 0, maximum: 10 }))),
		isWatched: t.Boolean(),
		progress: t.Nullable(MetadataPlaybackProgressSchema),
	},
	{ $id: "MetadataDetailsViewResponseUserState" },
);

export type MetadataDetailsViewResponseUserState = typeof MetadataDetailsViewResponseUserStateSchema.static;

/** Composite view for the movie / TV show details screen. */
// Full rows, not field projections — the details service always returns the
// complete aggregate, so every field is required in the contract.
export const MetadataDetailsViewResponseSchema = t.Object(
	{
		metadata: MetadataWithRelationSchema,
		mediaFiles: t.Array(MediaFileSchema),
		seasons: t.Array(SeasonWithEpisodesSchema),
		userState: MetadataDetailsViewResponseUserStateSchema,
		// Server-resolved smart play (resume/next episode) for this title.
		smartPlay: t.Nullable(SmartPlaySuggestionSchema),
		/** Server-owned policy for this title; `userState` already carries the facts, so state is not duplicated here. */
		actions: t.Optional(ResourceActionsSchema),
	},
	{ $id: "MetadataDetailsViewResponse" },
);

export type MetadataDetailsViewResponse = typeof MetadataDetailsViewResponseSchema.static;

/**
 * Optional sections of the details view. `similar` and `collection` are the new
 * related-title reads; the other four are the existing aggregate. `metadata`,
 * `specialsCount` and `actions` are always returned. Progress stays inside
 * `userState.progress`; there is no top-level history.
 */
export type DetailsViewSection = "similar" | "collection" | "mediaFiles" | "seasons" | "smartPlay" | "userState";

/**
 * Query of `GET /metadata/:id/details-view`. `fields` selects columns of
 * `metadata` and `similar` items only (comma-separated field paths). `include`
 * limits which sections are computed and returned; omitting it returns all of
 * them, as before.
 */
export interface MetadataDetailsViewQuery<I extends DetailsViewSection = DetailsViewSection> {
	fields?: string | undefined;
	include?: I[] | undefined;
}

interface DetailsSectionValues<F extends string> {
	similar: Array<SelectFields<MetadataWithRelation, F>>;
	collection: CollectionWithRelations | null;
	mediaFiles: MetadataDetailsViewResponse["mediaFiles"];
	seasons: MetadataDetailsViewResponse["seasons"];
	smartPlay: MetadataDetailsViewResponse["smartPlay"];
	userState: MetadataDetailsViewResponse["userState"];
}

/**
 * Details view with projected metadata rows. Sections named in `include` are
 * present; every other section is optional because the server omits it. The
 * server always sends `specialsCount`. Without `fields`, `metadata` and
 * `similar` are full `MetadataWithRelation` rows.
 */
export type MetadataDetailsView<F extends string = string, I extends DetailsViewSection = DetailsViewSection> = Pick<
	MetadataDetailsViewResponse,
	"actions"
> & {
	metadata: SelectFields<MetadataWithRelation, F>;
	specialsCount: number;
} & Pick<DetailsSectionValues<F>, I> &
	Partial<Pick<DetailsSectionValues<F>, Exclude<DetailsViewSection, I>>>;
