import { t } from "elysia";

/** The three policies a profile can pick for a series' specials. */
export const SpecialsPolicySchema = t.Union([t.Literal("separate"), t.Literal("seasonZero"), t.Literal("hidden")], {
	$id: "SpecialsPolicy",
});

export type SpecialsPolicy = typeof SpecialsPolicySchema.static;

export const SeriesSpecialsSchema = t.Object(
	{
		metadataId: t.String(),
		specialsPolicy: SpecialsPolicySchema,
		specialsCount: t.Integer(),
	},
	{ $id: "SeriesSpecials" },
);

export type SeriesSpecials = typeof SeriesSpecialsSchema.static;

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
