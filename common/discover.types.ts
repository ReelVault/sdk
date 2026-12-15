import type { SelectFields } from "./contract/fields";
import { FieldsQuerySchema } from "./contract/filters";
import { PageResponseSchema } from "./contract/page";
import {
	type MetadataListItem,
	MetadataListItemSchema,
	type MetadataNewContentFields,
	MetadataNewContentFieldsSchema,
	MetadataSchema,
	type MetadataWithRelation,
	MetadataWithRelationSchema,
} from "./metadata.types";
import { MetadataImageTypesQuerySchema } from "./metadata-images";
import { t } from "./schema-t";
import { BoundedInteger, WireTimestamp } from "./schema-utils";

/**
 * Why a title was recommended. The server sends the kind and the provider
 * label only; clients build the sentence in their own language.
 * - `collection`, `keyword`, `genre`: a shared theme (`label` is its name).
 * - `credit`: a shared crew member (`label` is the person, `role` the provider's job name, e.g. "Director").
 * - `person`: a shared billed cast member (`label` is the person).
 * - `seed`: close to one watched title (`label` is its title, `seedId` its metadata id).
 * - `popular`: no viewing history yet; well rated and recently added.
 * - `taste`: a match without one nameable feature.
 */
export const RecommendationReasonKindSchema = t.Union(
	[
		t.Literal("collection"),
		t.Literal("keyword"),
		t.Literal("genre"),
		t.Literal("credit"),
		t.Literal("person"),
		t.Literal("seed"),
		t.Literal("popular"),
		t.Literal("taste"),
	],
	{ $id: "RecommendationReasonKind" },
);

export const RecommendationReasonSchema = t.Object(
	{
		metadataId: t.String(),
		kind: RecommendationReasonKindSchema,
		label: t.Optional(t.String()),
		/** The provider's job name for a `credit`, in the provider's language. */
		role: t.Optional(t.String()),
		seedId: t.Optional(t.String()),
	},
	{ $id: "RecommendationReason" },
);

export const DiscoverResponseSchema = t.Object(
	{
		recentlyAddedMovies: t.Array(MetadataWithRelationSchema),
		recentlyAddedShows: t.Array(MetadataWithRelationSchema),
		/** Movies and shows in one list, kept for clients that show a single row. */
		recommendations: t.Array(MetadataWithRelationSchema),
		recommendedMovies: t.Optional(t.Array(MetadataWithRelationSchema)),
		recommendedShows: t.Optional(t.Array(MetadataWithRelationSchema)),
		/** One reason per title in `recommendations`, `recommendedMovies` and `recommendedShows`. */
		recommendationReasons: t.Optional(t.Array(RecommendationReasonSchema)),
		trending: t.Array(MetadataWithRelationSchema),
	},
	{ $id: "DiscoverResponse" },
);

export type RecommendationReasonKind = typeof RecommendationReasonKindSchema.static;
export type RecommendationReason = typeof RecommendationReasonSchema.static;
export type DiscoverResponse = typeof DiscoverResponseSchema.static;

/** The metadata rows a discover view may contain. Every section is an array of the same title shape. */
export const DiscoverSectionSchema = t.Union(
	[
		t.Literal("recommendations"),
		t.Literal("recommendedMovies"),
		t.Literal("recommendedShows"),
		t.Literal("trending"),
		t.Literal("recentlyAddedMovies"),
		t.Literal("recentlyAddedShows"),
	],
	{ $id: "DiscoverSection" },
);

export type DiscoverSection = typeof DiscoverSectionSchema.static;

/**
 * Query of `GET /discover`. `fields` selects the columns of every metadata item in
 * every returned section (comma-separated field paths); `sections` limits which
 * arrays are returned. Omitting `sections` returns all of them.
 */
export interface DiscoverQuery<S extends DiscoverSection = DiscoverSection> {
	limit?: number | undefined;
	sections?: S[] | undefined;
	fields?: string | undefined;
}

/** A discover title list whose rows are the metadata list item (title core plus new-content fields); `fields` projects them. */
export interface DiscoverTitlesResponse<F extends string = string> {
	data: Array<SelectFields<MetadataListItem, F>>;
	reasons?: RecommendationReason[] | undefined;
}

/** Optional call-out fields the server adds to discover cards; defined with the metadata schemas they extend. */
export { type MetadataNewContentFields, MetadataNewContentFieldsSchema };

/** The metadata card shared by discover sections, Top 10 and upcoming items. */
export const DiscoverMetadataSchema = t.Composite([MetadataWithRelationSchema, MetadataNewContentFieldsSchema], {
	$id: "DiscoverMetadata",
});

/**
 * The discover card under a field projection: `fields` projects only the relation
 * row, while the new-content call-outs are appended after the projection and ride
 * in full (at the default `F = string` this is the schema's static type).
 */
export type DiscoverMetadata<F extends string = string> = SelectFields<MetadataWithRelation, F> & MetadataNewContentFields;

/** A core metadata row with its new-content call-out fields, as company title lists return it (no relations). */
export const MetadataWithNewContentSchema = t.Composite([MetadataSchema, MetadataNewContentFieldsSchema], {
	$id: "MetadataWithNewContent",
});

export type MetadataWithNewContent = typeof MetadataWithNewContentSchema.static;

/** The `include` fragments every discover list accepts; each is off by default: the list-item fragments of `GET /metadata` without `actions`. */
export const DISCOVER_INCLUDES = ["state", "images", "genres", "rating"] as const;

export type DiscoverListInclude = (typeof DISCOVER_INCLUDES)[number];

/** The `include` values `GET /discover/recommendations` accepts: every discover fragment plus `reasons`. */
export const RECOMMENDATION_INCLUDES = [...DISCOVER_INCLUDES, "reasons"] as const;

export type RecommendationInclude = (typeof RECOMMENDATION_INCLUDES)[number];

/** Query of `GET /discover/recommendations`, `/trending` and `/recently-added`. */
export const DiscoverListQuerySchema = t.Object(
	{
		limit: t.Optional(BoundedInteger(1, 50, 10)),
		/** Restricts the list to movies or shows; omitted keeps both. */
		type: t.Optional(t.Union([t.Literal("movie"), t.Literal("tv_show")])),
		/**
		 * `images`/`genres`/`rating` add that fragment, `state` adds the active profile's
		 * `MetadataState` to each row, and `reasons` (recommendations only) adds
		 * one recommendation reason per title at page level.
		 */
		include: t.Optional(
			t.Array(t.Union([t.Literal("state"), t.Literal("images"), t.Literal("genres"), t.Literal("rating"), t.Literal("reasons")]), {
				maxItems: RECOMMENDATION_INCLUDES.length,
			}),
		),
	},
	{ $id: "DiscoverListQuery" },
);

export type DiscoverListQuery = typeof DiscoverListQuerySchema.static;

/** Query of the discover lists without `reasons` (`/trending`, `/recently-added`, `/discover/popular`): `DiscoverListQuery` without `reasons`, which only `/discover/recommendations` accepts. */
export type DiscoverStateQuery = Omit<DiscoverListQuery, "include"> & { include?: DiscoverListInclude[] | undefined };

/** The rows of a discover list, plus the recommendation reasons when asked for. */
export const DiscoverTitlesSchema = t.Object(
	{
		data: t.Array(MetadataListItemSchema),
		reasons: t.Optional(t.Array(RecommendationReasonSchema)),
	},
	{ $id: "DiscoverTitles" },
);

export type DiscoverTitles = typeof DiscoverTitlesSchema.static;

export const Top10WindowSchema = t.Union([t.Literal("week"), t.Literal("month")], { $id: "Top10Window" });

export type Top10Window = typeof Top10WindowSchema.static;

/** `GET /discover/popular` — a missing window defaults to `week`, the limit to 10; `images`/`genres` add that fragment and `state` adds the active profile's `MetadataState` to each card. */
export const Top10QuerySchema = t.Composite(
	[
		t.Object({
			window: t.Optional(Top10WindowSchema),
			type: t.Optional(t.Union([t.Literal("movie"), t.Literal("tv_show")])),
			limit: t.Optional(BoundedInteger(1, 50, 10)),
			include: t.Optional(
				t.Array(t.Union([t.Literal("state"), t.Literal("images"), t.Literal("genres"), t.Literal("rating")]), {
					maxItems: DISCOVER_INCLUDES.length,
				}),
			),
		}),
		FieldsQuerySchema,
		MetadataImageTypesQuerySchema,
	],
	{ $id: "Top10Query" },
);

export type Top10Query = typeof Top10QuerySchema.static;

/** One rank of the server-wide completion ranking; item order is the server's. */
export const Top10ItemSchema = t.Object(
	{
		rank: t.Integer({ minimum: 1 }),
		plays: t.Integer({ minimum: 1 }),
		metadata: MetadataListItemSchema,
	},
	{ $id: "Top10Item" },
);

export type Top10Item = typeof Top10ItemSchema.static;

export const Top10ResponseSchema = t.Object(
	{
		window: Top10WindowSchema,
		/** ISO date-time strings on the wire; the server serializes Dates to JSON. */
		since: WireTimestamp,
		generatedAt: WireTimestamp,
		items: t.Array(Top10ItemSchema),
	},
	{ $id: "Top10Response" },
);

/** A Top 10 page whose cards are projected to the caller's `fields`; without a projection (`F = string`) the full card. */
export type Top10Response<F extends string = string> = Omit<typeof Top10ResponseSchema.static, "items"> & {
	items: Array<Omit<Top10Item, "metadata"> & { metadata: SelectFields<MetadataListItem, F> }>;
};

/** The card shared by the upcoming calendar and the random pick. */
export const DiscoverCardSchema = t.Object(
	{
		id: t.String(),
		type: t.Union([t.Literal("movie"), t.Literal("episode")]),
		title: t.String(),
		subtitle: t.Nullable(t.String()),
		imagePath: t.Nullable(t.String()),
		year: t.Nullable(t.Integer()),
		airDate: t.Nullable(t.String()),
		seasonNumber: t.Nullable(t.Integer()),
		episodeNumber: t.Nullable(t.Integer()),
		absoluteNumber: t.Nullable(t.Integer()),
		available: t.Boolean(),
	},
	{ $id: "DiscoverCard" },
);

export type DiscoverCard = typeof DiscoverCardSchema.static;

export const UpcomingQuerySchema = t.Object(
	{
		from: t.Optional(t.String({ pattern: String.raw`^\d{4}-\d{2}-\d{2}$`, maxLength: 10 })),
		to: t.Optional(t.String({ pattern: String.raw`^\d{4}-\d{2}-\d{2}$`, maxLength: 10 })),
		libraryId: t.Optional(t.String({ minLength: 1, maxLength: 256 })),
		type: t.Optional(t.Union([t.Literal("movie"), t.Literal("episode"), t.Literal("any")])),
		page: t.Optional(t.IntegerString({ minimum: 1 })),
		limit: t.Optional(BoundedInteger(1, 50, 20)),
	},
	{ $id: "UpcomingQuery" },
);

export type UpcomingQuery = typeof UpcomingQuerySchema.static;

export const UpcomingPageSchema = PageResponseSchema(DiscoverCardSchema);

export type UpcomingPage = typeof UpcomingPageSchema.static;

export const RandomPickQuerySchema = t.Object(
	{
		type: t.Optional(t.Union([t.Literal("movie"), t.Literal("episode"), t.Literal("any")])),
		unwatched: t.Optional(t.Boolean()),
		libraryId: t.Optional(t.String({ minLength: 1, maxLength: 256 })),
		genreId: t.Optional(t.String({ minLength: 1, maxLength: 256 })),
	},
	{ $id: "RandomPickQuery" },
);

export type RandomPickQuery = typeof RandomPickQuerySchema.static;

export const RandomPickSchema = t.Composite(
	[
		DiscoverCardSchema,
		t.Object({
			reason: t.Union([t.Literal("random"), t.Literal("unwatched")]),
			source: t.Literal("library"),
		}),
	],
	{ $id: "RandomPick" },
);

export type RandomPick = typeof RandomPickSchema.static;
