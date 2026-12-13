import { t } from "./schema-t";

export const SmartPlaySuggestionSchema = t.Object(
	{
		type: t.Union([t.Literal("continue"), t.Literal("next_episode"), t.Literal("new")]),
		mediaFileId: t.String(),
		audioStreamIndex: t.Optional(t.Nullable(t.Integer())),
		subtitleId: t.Optional(t.Nullable(t.String())),
		/** Optional display metadata — series suggestions carry these so the player can label the next episode. */
		seasonNumber: t.Optional(t.Number()),
		episodeNumber: t.Optional(t.Number()),
		episodeTitle: t.Optional(t.String()),
		seriesTitle: t.Optional(t.String()),
		year: t.Optional(t.Number()),
	},
	{ $id: "SmartPlaySuggestion" },
);

export type SmartPlaySuggestion = typeof SmartPlaySuggestionSchema.static;

export const SmartPlayResponseSchema = t.Object(
	{
		suggestion: t.Nullable(SmartPlaySuggestionSchema),
		/** Number of specials of the title; older servers omit it. */
		specialsCount: t.Optional(t.Integer()),
	},
	{ $id: "SmartPlayResponse" },
);
export const BatchSmartPlayResponseSuggestionsItemSchema = t.Object(
	{
		metadataId: t.String(),
		suggestion: t.Nullable(SmartPlaySuggestionSchema),
		inWatchlist: t.Boolean(),
	},
	{ $id: "BatchSmartPlayResponseSuggestionsItem" },
);

export type BatchSmartPlayResponseSuggestionsItem = typeof BatchSmartPlayResponseSuggestionsItemSchema.static;

/** `GET /me/playback-suggestions?metadataIds=` — one call for grids/rails of cards. */
export const BatchSmartPlayResponseSchema = t.Object(
	{
		suggestions: t.Array(BatchSmartPlayResponseSuggestionsItemSchema),
	},
	{ $id: "BatchSmartPlayResponse" },
);

export type BatchSmartPlayResponse = typeof BatchSmartPlayResponseSchema.static;

export type SmartPlayResponse = typeof SmartPlayResponseSchema.static;
