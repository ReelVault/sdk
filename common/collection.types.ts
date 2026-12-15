import { SortQuerySchema } from "@sdk/common/contract/sorting";
import { ResourceActionsSchema } from "./contract/actions";
import type { FieldsQuery } from "./contract/fields";
import { ImageSchema } from "./image.types";
import type { MetadataSorting } from "./metadata.types";
import { ProviderSchema } from "./provider-entity.types";
import { t } from "./schema-t";
import { EntitySchema, WireTimestamp } from "./schema-utils";

export const CollectionSortModeSchema = t.Union(
	[
		t.Literal("release_date", { description: "Sort by release date (ascending)." }),
		t.Literal("manual", { description: "Sort by manually configured order." }),
		t.Literal("alphabetical", { description: "Sort by title (ascending)." }),
		t.Literal("recently_added", { description: "Sort by recently added (descending)." }),
	],
	{ $id: "CollectionSortMode" },
);

export type CollectionSortMode = typeof CollectionSortModeSchema.static;

/** The server sort (`MetadataSorting` keys) the items of a collection are listed with. */
export interface CollectionItemsSort {
	sortBy: NonNullable<MetadataSorting["sortBy"]>;
	sortOrder: NonNullable<MetadataSorting["sortOrder"]>;
}

/**
 * The `MetadataSorting` sort for each collection sort mode: the one mapping
 * every client sends when listing a collection's items. Alphabetical sorts by
 * `sortTitle` (the server falls back to `title` when no override is set),
 * never by raw `title`.
 */
export const COLLECTION_ITEMS_SORT: Record<CollectionSortMode, CollectionItemsSort> = {
	release_date: { sortBy: "releaseDate", sortOrder: "asc" },
	manual: { sortBy: "collectionOrder", sortOrder: "asc" },
	alphabetical: { sortBy: "sortTitle", sortOrder: "asc" },
	recently_added: { sortBy: "recentlyAdded", sortOrder: "desc" },
};

export const CollectionSchema = EntitySchema(
	t.Object({
		id: t.String(),
		stableKey: t.String(),
		name: t.String(),
		sortMode: CollectionSortModeSchema,
		/** Server-owned policy; inherited by `CollectionWithRelationsSchema` through the composite. */
		actions: t.Optional(ResourceActionsSchema),
	}),
	"Collection",
);

export type Collection = typeof CollectionSchema.static;

/** The `include` values `GET /collections/:id` accepts; every fragment is off by default. */
export const COLLECTION_INCLUDES = ["actions", "images", "providers", "metadataCount"] as const;

export type CollectionInclude = (typeof COLLECTION_INCLUDES)[number];

/** Query of `GET /collections/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type CollectionByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: CollectionInclude[] | undefined };

/**
 * `GET /collections/:id` response: the frozen core row always (`actions` stays
 * the core schema's optional server-owned policy, present only when asked
 * for), and each `include` fragment — `actions` or the collection's images —
 * only when its value was requested.
 */
export const CollectionByIdResponseSchema = t.Composite(
	[
		CollectionSchema,
		t.Object({
			images: t.Optional(
				t.Array(
					t.Object({
						imageType: t.String(),
						data: t.Nullable(ImageSchema),
					}),
				),
			),
			providers: t.Optional(t.Array(ProviderSchema)),
			metadataCount: t.Optional(t.Number()),
		}),
	],
	{ $id: "CollectionByIdResponse" },
);

export type CollectionByIdResponse = typeof CollectionByIdResponseSchema.static;

export const CollectionWithRelationsSchema = t.Composite(
	[
		CollectionSchema,
		t.Object({
			providers: t.Array(ProviderSchema),
			metadataCount: t.Number(),
			/** Ranked collage posters with their image version for cache busting. */
			posterImages: t.Array(t.Object({ imageId: t.String(), updatedAt: WireTimestamp })),
		}),
	],
	{ $id: "CollectionWithRelations" },
);

export type CollectionWithRelations = typeof CollectionWithRelationsSchema.static;

export const CreateCollectionSchema = t.Object(
	{
		name: t.String({ minLength: 1 }),
		sortMode: t.Optional(CollectionSortModeSchema),
	},
	{ $id: "CreateCollection" },
);

export type CreateCollection = typeof CreateCollectionSchema.static;

export const UpdateCollectionSchema = t.Partial(CreateCollectionSchema, { $id: "UpdateCollection" });

export type UpdateCollection = typeof UpdateCollectionSchema.static;

export const UpdateCollectionOrderSchema = t.Object(
	{
		metadataIds: t.Array(t.String({ minLength: 1 }), { minItems: 1 }),
	},
	{ $id: "UpdateCollectionOrder" },
);

export const CollectionFiltersSchema = t.Object(
	{
		name: t.Optional(t.String()),
		minItems: t.Optional(t.Numeric({ minimum: 1, description: "Minimum number of metadata items in a collection. Defaults to 2." })),
	},
	{ $id: "CollectionFilters" },
);

export type CollectionFilters = typeof CollectionFiltersSchema.static;

export const CollectionSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("name"), t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "CollectionSorting" },
);

export type CollectionSorting = typeof CollectionSortingSchema.static;
