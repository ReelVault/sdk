import { SortQuerySchema } from "@sdk/common/contract/sorting";
import { CatalogMediaTypeSchema } from "./catalog-media-type";
import type { SelectFields } from "./contract/fields";
import { BooleanFilterSchema } from "./contract/filters";
import type { PaginatedResponse } from "./contract/pagination";
import { type MetadataWithRelation, MetadataWithRelationSchema } from "./metadata.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const WatchlistSchema = EntitySchema(t.Object({ id: t.String(), profileId: t.String(), metadataId: t.String() }), "Watchlist");

export type Watchlist = typeof WatchlistSchema.static;

export const WatchlistCountsSchema = t.Object(
	{ movie: t.Integer({ minimum: 0 }), tv_show: t.Integer({ minimum: 0 }) },
	{ $id: "WatchlistCounts" },
);

export type WatchlistCounts = typeof WatchlistCountsSchema.static;

/** `GET /me/watchlist?hydrate=true` — every item carries its full metadata card. */
export const HydratedWatchlistItemSchema = t.Composite([WatchlistSchema, t.Object({ metadata: MetadataWithRelationSchema })], {
	$id: "HydratedWatchlistItem",
});

export type HydratedWatchlistItem = typeof HydratedWatchlistItemSchema.static;

/** A `GET /me/watchlist` page with the caller's field projection and the per-type totals. */
export type WatchlistPage<F extends string = string> = PaginatedResponse<SelectFields<Watchlist, F>> & { counts?: WatchlistCounts };

/** A hydrated `GET /me/watchlist` page with the per-type totals; in hydrate mode `fields` projects the embedded card while the watchlist row stays complete. */
export type HydratedWatchlistPage<F extends string = string> = PaginatedResponse<
	Watchlist & { metadata: SelectFields<MetadataWithRelation, F> }
> & {
	counts?: WatchlistCounts;
};

export const CreateWatchlistSchema = t.Object(
	{
		metadataId: t.String(),
		profileId: t.Optional(t.String()),
	},
	{ $id: "CreateWatchlist" },
);

export type CreateWatchlist = typeof CreateWatchlistSchema.static;

/** `POST /me/watchlist/bulk-create` and `bulk-delete` — the titles to put on or take off the list (1 to 500). */
export const WatchlistBulkBodySchema = t.Object(
	{
		metadataIds: t.Array(t.String({ minLength: 1, maxLength: 128 }), { minItems: 1, maxItems: 500 }),
	},
	{ $id: "WatchlistBulkBody" },
);

export type WatchlistBulkBody = typeof WatchlistBulkBodySchema.static;

export const WatchlistBulkResponseSchema = t.Object(
	{
		success: t.Literal(true),
		added: t.Integer({ minimum: 0 }),
		removed: t.Integer({ minimum: 0 }),
	},
	{ $id: "WatchlistBulkResponse" },
);

export type WatchlistBulkResponse = typeof WatchlistBulkResponseSchema.static;

/** `DELETE /me/watchlist` — empties the watchlist of the active profile. */
export const WatchlistClearResponseSchema = t.Object(
	{
		success: t.Literal(true),
		removed: t.Integer({ minimum: 0 }),
	},
	{ $id: "WatchlistClearResponse" },
);

export type WatchlistClearResponse = typeof WatchlistClearResponseSchema.static;

export const WatchlistFiltersSchema = t.Object(
	{
		profileId: t.Optional(t.String()),
		metadataId: t.Optional(t.String()),

		// 1.4.0 catalog filters; `watched` is scoped to the active profile server-side.
		q: t.Optional(t.String({ maxLength: 200 })),
		type: t.Optional(CatalogMediaTypeSchema),
		libraryIds: t.Optional(t.String()),
		genreIds: t.Optional(t.String()),
		yearFrom: t.Optional(t.Numeric()),
		yearTo: t.Optional(t.Numeric()),
		watched: t.Optional(BooleanFilterSchema),
	},
	{ $id: "WatchlistFilters" },
);

export type WatchlistFilters = typeof WatchlistFiltersSchema.static;

export const WatchlistSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(
				t.Union([t.Literal("createdAt"), t.Literal("updatedAt"), t.Literal("title"), t.Literal("year"), t.Literal("releaseDate")]),
			),
		}),
	],
	{ $id: "WatchlistSorting" },
);

export type WatchlistSorting = typeof WatchlistSortingSchema.static;
