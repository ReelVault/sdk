import { t } from "elysia";
import { SubtitleDelayMsSchema } from "./media-chapters";

/** The three policies a profile can pick for a series' specials. */
export const SpecialsPolicySchema = t.Union([t.Literal("separate"), t.Literal("seasonZero"), t.Literal("hidden")], {
	$id: "SpecialsPolicy",
});

export type SpecialsPolicy = typeof SpecialsPolicySchema.static;

/** The four episode orders a profile can pick for one series. */
export const EpisodeOrderModeSchema = t.Union([t.Literal("airing"), t.Literal("dvd"), t.Literal("absolute"), t.Literal("manual")], {
	$id: "EpisodeOrderMode",
});

export type EpisodeOrderMode = typeof EpisodeOrderModeSchema.static;

export const EpisodeOrderBodySchema = t.Object(
	{
		mode: EpisodeOrderModeSchema,
		episodeIds: t.Optional(t.Array(t.String({ minLength: 1 }), { maxItems: 500 })),
	},
	{ $id: "EpisodeOrderBody" },
);

export type EpisodeOrderBody = typeof EpisodeOrderBodySchema.static;

export const SeriesOrderSchema = t.Object(
	{
		metadataId: t.String(),
		mode: EpisodeOrderModeSchema,
		episodeIds: t.Array(t.String()),
		manualEpisodeIds: t.Array(t.String()),
	},
	{ $id: "SeriesOrder" },
);

export type SeriesOrder = typeof SeriesOrderSchema.static;

/** One profile's saved settings for one series; the single resource behind `/me/series/{metadataId}/preferences`. */
export const SeriesPreferencesSchema = t.Object(
	{
		metadataId: t.String(),
		specialsPolicy: SpecialsPolicySchema,
		specialsCount: t.Integer(),
		order: SeriesOrderSchema,
		subtitleDelayMs: SubtitleDelayMsSchema,
	},
	{ $id: "SeriesPreferences" },
);

export type SeriesPreferences = typeof SeriesPreferencesSchema.static;

/** Merge-patch body: omitted fields stay as they are; `subtitleDelayMs: null` removes the series delay. */
export const UpdateSeriesPreferencesBodySchema = t.Object(
	{
		specialsPolicy: t.Optional(SpecialsPolicySchema),
		order: t.Optional(EpisodeOrderBodySchema),
		subtitleDelayMs: t.Optional(t.Union([SubtitleDelayMsSchema, t.Null()])),
	},
	{ $id: "UpdateSeriesPreferencesBody" },
);

export type UpdateSeriesPreferencesBody = typeof UpdateSeriesPreferencesBodySchema.static;
