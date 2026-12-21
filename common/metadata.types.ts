import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { CatalogMediaTypeSchema } from "./catalog-media-type";
import { RefreshScopeSchema } from "./catalog-refresh";
import { CollectionSchema, CollectionWithRelationsSchema } from "./collection.types";
import { CompanySchema } from "./companies.types";
import { ResourceActionsSchema } from "./contract/actions";
import type { FieldsQuery, SelectFields } from "./contract/fields";
import { BooleanFilterSchema, MetadataResolutionFilterSchema } from "./contract/filters";
import { RelationPageSchema } from "./contract/page";
import { GenreSchema } from "./genre.types";
import { ImageSchema } from "./image.types";
import { KeywordSchema } from "./keyword.types";
import { MediaFileWithRelationSchema } from "./media-file.types";
import { MetadataStateSchema } from "./metadata-state";
import { PersonSchema } from "./people.types";
import { ProviderSchema } from "./provider-entity.types";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";
import { SeasonSchema } from "./season.types";

/**
 * The title core a card or row needs: the public id and the display fields.
 * Provider identity, match bookkeeping and money figures are administrator
 * configuration (`MetadataConfiguration`), never core.
 */
export const MetadataSchema = t.Object(
	{
		id: t.String(),
		title: t.String(),
		originalTitle: t.Nullable(t.String()),
		overview: t.Nullable(t.String()),
		tagline: t.Nullable(t.String()),
		type: CatalogMediaTypeSchema,
		status: t.Nullable(t.String()),
		/** Content/advisory rating (e.g. `TV-MA`); null when unknown. */
		contentRating: t.Nullable(t.String()),
		releaseDate: t.String(),
		/** Denormalized runtime of the title's media, in seconds; null until media is analyzed. */
		runtimeSeconds: t.Nullable(t.Integer({ minimum: 0 })),
		originCountry: t.Nullable(t.String()),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Metadata" },
);

export type Metadata = typeof MetadataSchema.static;

/** Administrator-only fragment of a title (`include=configuration`): provider identity, matching bookkeeping and money. */
export const MetadataConfigurationSchema = t.Object(
	{
		stableKey: t.String(),
		primaryProviderId: t.Nullable(t.String()),
		/** Manual sort override (admin only, never provider-written); NULL sorts by `title`. */
		sortTitle: t.Nullable(t.String()),
		/** Episode numbering display/order mode (admin only); NULL = seasonal. */
		numberingMode: t.Nullable(t.Union([t.Literal("seasonal"), t.Literal("absolute")])),
		budget: t.Nullable(t.Integer()),
		revenue: t.Nullable(t.Integer()),
		popularity: t.Number({ minimum: 0 }),
		matchScore: t.Nullable(t.Number({ minimum: 0, maximum: 1 })),
		hasMissingTranslation: t.Boolean(),
	},
	{ $id: "MetadataConfiguration" },
);

export type MetadataConfiguration = typeof MetadataConfigurationSchema.static;

export const MetadataTypeSchema = MetadataSchema.properties.type;

export type MetadataType = typeof MetadataTypeSchema.static;

export const MetadataRatingSchema = t.Object(
	{
		metadataId: t.String(),
		source: t.String(),
		label: t.Nullable(t.String()),
		value: t.Number(),
		votes: t.Integer({ minimum: 0 }),
		maxValue: t.Integer({ minimum: 1 }),
		url: t.Nullable(t.String()),
	},
	{ $id: "MetadataRating" },
);

/** Optional call-out fields the server adds to title cards. */
export const MetadataNewContentFieldsSchema = t.Object(
	{
		/** ISO timestamp of the newest media file; null when the title has no media. */
		latestMediaCreatedAt: t.Nullable(t.String()),
		/** `"title"` for a newly added title, `"episodes"` for new media on an existing title. */
		newContent: t.Union([t.Literal("title"), t.Literal("episodes"), t.Null()]),
	},
	{ $id: "MetadataNewContentFields" },
);

export type MetadataNewContentFields = typeof MetadataNewContentFieldsSchema.static;

export const MetadataWithRelationSchema = t.Composite(
	[
		MetadataSchema,
		t.Object({
			collections: t.Array(CollectionSchema),
			companies: t.Array(CompanySchema),
			genres: t.Array(GenreSchema),
			keywords: t.Array(KeywordSchema),
			cast: t.Array(
				t.Object({
					role: t.String(),
					character: t.Nullable(t.String()),
					sortOrder: t.Integer({ minimum: -1 }),
					data: t.Nullable(PersonSchema),
				}),
			),
			crew: t.Array(
				t.Object({
					job: t.String(),
					department: t.String(),
					data: t.Nullable(PersonSchema),
				}),
			),
			images: t.Array(
				t.Object({
					imageType: t.String(),
					data: t.Nullable(ImageSchema),
				}),
			),
			rating: t.Object({
				avgScore: t.Number(),
				scores: t.Array(MetadataRatingSchema),
			}),
			providers: t.Array(ProviderSchema),
			lockedFields: t.Array(t.String()),
		}),
	],
	{ $id: "MetadataWithRelation" },
);

export type MetadataWithRelation = typeof MetadataWithRelationSchema.static;

/** A similar title: the relation row plus the new-content call-outs the card badges read. */
export const MetadataSimilarItemSchema = t.Composite([MetadataWithRelationSchema, MetadataNewContentFieldsSchema], {
	$id: "MetadataSimilarItem",
});

/** The `include` values `GET /metadata/:id` accepts; every relation is off by default. */
export const METADATA_INCLUDES = [
	"state",
	"actions",
	"images",
	"genres",
	"companies",
	"keywords",
	"cast",
	"crew",
	"collection",
	"collections",
	"rating",
	"seasons",
	"mediaFiles",
	"similar",
	"externalIds",
	"configuration",
] as const;

export type MetadataInclude = (typeof METADATA_INCLUDES)[number];

/** Query of `GET /metadata/:id`: `fields` projects the core row, `include` adds the named relations. */
export type MetadataByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: MetadataInclude[] | undefined };

/**
 * `GET /metadata/:id` response: the frozen core row always, and each `include`
 * fragment only when its value was requested. Attribute groups reuse the
 * `MetadataWithRelation` relation shapes; `collection`, `seasons`, `mediaFiles`
 * and `similar` reuse their owning route's item schema. `configuration`
 * (provider identity, matching bookkeeping and money) is administrator-only.
 */
export const MetadataByIdResponseSchema = t.Composite(
	[
		MetadataSchema,
		MetadataNewContentFieldsSchema,
		t.Object({
			state: t.Optional(MetadataStateSchema),
			actions: t.Optional(ResourceActionsSchema),
			images: t.Optional(MetadataWithRelationSchema.properties.images),
			genres: t.Optional(MetadataWithRelationSchema.properties.genres),
			companies: t.Optional(MetadataWithRelationSchema.properties.companies),
			keywords: t.Optional(MetadataWithRelationSchema.properties.keywords),
			cast: t.Optional(MetadataWithRelationSchema.properties.cast),
			crew: t.Optional(MetadataWithRelationSchema.properties.crew),
			collection: t.Optional(t.Nullable(CollectionWithRelationsSchema)),
			collections: t.Optional(MetadataWithRelationSchema.properties.collections),
			rating: t.Optional(MetadataWithRelationSchema.properties.rating),
			seasons: t.Optional(RelationPageSchema(SeasonSchema)),
			mediaFiles: t.Optional(RelationPageSchema(MediaFileWithRelationSchema)),
			similar: t.Optional(RelationPageSchema(MetadataSimilarItemSchema)),
			externalIds: t.Optional(t.Array(ProviderSchema)),
			configuration: t.Optional(MetadataConfigurationSchema),
		}),
	],
	{ $id: "MetadataByIdResponse" },
);

/**
 * The by-id response under a field projection: `fields` projects only the core
 * row, while the new-content call-outs and every `include` fragment ride in full
 * (at the default `F = string` this is the schema's static type).
 */
export type MetadataByIdResponse<F extends string = string> = SelectFields<Metadata, F> &
	Omit<typeof MetadataByIdResponseSchema.static, keyof Metadata>;

/** The `include` values `GET /metadata` accepts; every fragment is off by default. */
export const METADATA_LIST_INCLUDES = ["state", "actions", "images", "genres", "rating"] as const;

export type MetadataListInclude = (typeof METADATA_LIST_INCLUDES)[number];

/** The `include` values `GET /metadata/:id/similar` accepts; every fragment is off by default. */
export const METADATA_SIMILAR_INCLUDES = ["state"] as const;

export type MetadataSimilarInclude = (typeof METADATA_SIMILAR_INCLUDES)[number];

/**
 * `GET /metadata` row: the core title plus its new-content fields always, and
 * each `include` fragment (`images`, `genres`, `state`, `actions`) only when
 * its value was requested.
 */
export const MetadataListItemSchema = t.Composite(
	[
		MetadataSchema,
		MetadataNewContentFieldsSchema,
		t.Object({
			images: t.Optional(MetadataWithRelationSchema.properties.images),
			genres: t.Optional(MetadataWithRelationSchema.properties.genres),
			rating: t.Optional(MetadataWithRelationSchema.properties.rating),
			state: t.Optional(MetadataStateSchema),
			actions: t.Optional(ResourceActionsSchema),
		}),
	],
	{ $id: "MetadataListItem" },
);

/**
 * The list row under a field projection: `fields` projects only the core row,
 * while the new-content call-outs always ride and each `include` fragment stays
 * optional — present only when the route actually loads it (at the default
 * `F = string` this is the schema's static type).
 */
export type MetadataListItem<F extends string = string> = SelectFields<Metadata, F> &
	Omit<typeof MetadataListItemSchema.static, keyof Metadata>;

export const CreateMetadataSchema = t.Object(
	{
		title: t.String({ minLength: 1 }),
		sortTitle: t.Optional(t.Nullable(t.String())),
		numberingMode: t.Optional(t.Nullable(t.Union([t.Literal("seasonal"), t.Literal("absolute")]))),
		// null clears an optional field; an absent key leaves it unchanged.
		originalTitle: t.Optional(t.Nullable(t.String())),
		overview: t.Optional(t.Nullable(t.String())),
		tagline: t.Optional(t.Nullable(t.String())),
		type: MetadataTypeSchema,
		status: t.Optional(t.Nullable(t.String())),
		releaseDate: t.String(),
		budget: t.Optional(t.Nullable(t.Numeric({ minimum: 0 }))),
		revenue: t.Optional(t.Nullable(t.Numeric({ minimum: 0 }))),
		matchScore: t.Optional(t.Numeric({ minimum: 0, maximum: 1 })),
		hasMissingTranslation: t.Optional(t.Boolean()),
		lockedFields: t.Optional(t.Array(t.String())),
	},
	{ $id: "CreateMetadata" },
);

export type CreateMetadata = typeof CreateMetadataSchema.static;

export const UpdateMetadataSchema = t.Partial(CreateMetadataSchema, { $id: "UpdateMetadata" });

export type UpdateMetadata = typeof UpdateMetadataSchema.static;

/** Body of `POST /metadata/:id/refresh`: a full title refresh, or its artwork only. Both answer the queued operation. */
export const MetadataRefreshBodySchema = t.Object({ scope: RefreshScopeSchema }, { $id: "MetadataRefreshBody" });

export type MetadataRefreshBody = typeof MetadataRefreshBodySchema.static;

/** How a metadata list groups its rows; `none` leaves the flat order untouched. */
export const MetadataGroupBySchema = t.Union([t.Literal("decade"), t.Literal("genre"), t.Literal("none")], { $id: "MetadataGroupBy" });

export type MetadataGroupBy = typeof MetadataGroupBySchema.static;

export const MetadataFiltersSchema = t.Object(
	{
		title: t.Optional(t.String()),
		startsWith: t.Optional(
			t.String({
				maxLength: 1,
				description: "First-letter browse: A–Z matches the title's first character, # matches any non-alphabetic start.",
			}),
		),
		type: t.Optional(MetadataTypeSchema),
		yearFrom: t.Optional(t.Numeric()),
		yearTo: t.Optional(t.Numeric()),
		status: t.Optional(t.String()),
		hasMediaFiles: t.Optional(t.Union([t.Boolean(), t.BooleanString()])),
		minMatchScore: t.Optional(t.Numeric({ minimum: 0, maximum: 1 })),
		maxMatchScore: t.Optional(t.Numeric({ minimum: 0, maximum: 1 })),
		lowConfidence: t.Optional(t.Union([t.Boolean(), t.BooleanString()])),
		missingTranslation: t.Optional(t.Union([t.Boolean(), t.BooleanString()])),

		// Playback-derived filters — duration comes from the linked media files,
		// watched/rating are scoped to the caller's profile server-side.
		minDurationMinutes: t.Optional(t.Numeric({ minimum: 0 })),
		maxDurationMinutes: t.Optional(t.Numeric({ minimum: 0 })),
		watchedStatus: t.Optional(t.Union([t.Literal("watched"), t.Literal("unwatched"), t.Literal("in_progress")])),
		userRating: t.Optional(t.Union([t.Literal("liked"), t.Literal("disliked"), t.Literal("unrated")])),

		// comma-separated IDs
		metadataIds: t.Optional(t.String()),
		libraryIds: t.Optional(t.String()),
		companyIds: t.Optional(t.String()),
		genreIds: t.Optional(t.String()),
		keywordIds: t.Optional(t.String()),
		collectionIds: t.Optional(t.String()),
		castIds: t.Optional(t.String()),
		crewIds: t.Optional(t.String()),
		personIds: t.Optional(t.String()),
		fileIds: t.Optional(t.String()),

		// 1.4.0 catalog filters. Booleans use the shared query primitive so `false`
		// survives parsing; dates are ISO 8601 and either range side may be open.
		q: t.Optional(t.String({ maxLength: 200 })),
		decade: t.Optional(t.IntegerString()),
		releaseDateFrom: t.Optional(WireTimestamp),
		releaseDateTo: t.Optional(WireTimestamp),
		addedFrom: t.Optional(WireTimestamp),
		addedTo: t.Optional(WireTimestamp),
		hasPoster: t.Optional(BooleanFilterSchema),
		available: t.Optional(BooleanFilterSchema),
		inDefaultList: t.Optional(BooleanFilterSchema),
		originCountry: t.Optional(t.String()),
		statuses: t.Optional(t.String()),
		genreMode: t.Optional(t.Union([t.Literal("any"), t.Literal("all")])),
		excludeGenreIds: t.Optional(t.String()),
		ratingFrom: t.Optional(t.Numeric()),
		ratingTo: t.Optional(t.Numeric()),
		runtimeFrom: t.Optional(t.Numeric()),
		runtimeTo: t.Optional(t.Numeric()),
		lastWatchedFrom: t.Optional(WireTimestamp),
		lastWatchedTo: t.Optional(WireTimestamp),

		// Stream-derived facet selections, echoed back as catalog filters.
		resolution: t.Optional(MetadataResolutionFilterSchema),
		audioLanguage: t.Optional(t.String()),
		subtitleLanguage: t.Optional(t.String()),
	},
	{ $id: "MetadataFilters" },
);

export type MetadataFilters = typeof MetadataFiltersSchema.static;

/**
 * Grouping and ordering modifiers of `GET /v1/metadata`. `unwatchedFirst` is a
 * sort modifier rather than a filter, and `foldersFirst` orders by library path
 * before the requested sort.
 */
export const MetadataGroupingSchema = t.Object(
	{
		groupBy: t.Optional(MetadataGroupBySchema),
		foldersFirst: t.Optional(t.Boolean()),
		unwatchedFirst: t.Optional(t.Boolean()),
	},
	{ $id: "MetadataGrouping" },
);

export type MetadataGrouping = typeof MetadataGroupingSchema.static;

export {
	isMetadataImageKind,
	METADATA_IMAGE_KINDS,
	type MetadataImageKind,
	type MetadataImageTypesQuery,
	MetadataImageTypesQuerySchema,
} from "./metadata-images";

export const MetadataSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(
				t.Union([
					t.Literal("title"),
					t.Literal("sortTitle"),
					t.Literal("releaseDate"),
					t.Literal("budget"),
					t.Literal("revenue"),
					t.Literal("popularity"),
					t.Literal("matchScore"),
					t.Literal("createdAt"),
					t.Literal("updatedAt"),
					t.Literal("recentlyAdded", {
						description: "Order by when a media file was last added to the title, so a show moves up when it gets new episodes.",
					}),
					t.Literal("collectionOrder", { description: "Order by the manual position within a single collection." }),
					t.Literal("castOrder", { description: "Order by role prominence of the actor in the cast." }),
					t.Literal("rating", { description: "Order by the denormalized average rating." }),
					t.Literal("runtime", { description: "Order by the denormalized runtime." }),
					t.Literal("addedAt", { description: "Order by when the title was added." }),
				]),
			),
		}),
	],
	{ $id: "MetadataSorting" },
);

export type MetadataSorting = typeof MetadataSortingSchema.static;
