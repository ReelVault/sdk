import { EnumFilterSchema, EnumListSchema, FieldsQuerySchema } from "./contract/filters";
import type { SelectFields } from "./contract/fields";
import { PageResponseSchema } from "./contract/page";
import { PaginationQuerySchema } from "./contract/pagination";
import { t } from "./schema-t";

/** Entity kinds a universal search may return and filter by. */
export const SEARCH_RESULT_TYPES = ["movie", "tv_show", "person", "collection", "genre", "keyword", "company", "episode"] as const;

export const SearchResultTypeSchema = EnumFilterSchema(SEARCH_RESULT_TYPES);

export type SearchResultType = typeof SearchResultTypeSchema.static;

/**
 * Safe projection for one search hit. Only card data crosses the boundary:
 * extra properties are refused so a raw database row can never leak through.
 */
export const SearchResultSchema = t.Object(
	{
		type: SearchResultTypeSchema,
		id: t.String({ minLength: 1 }),
		title: t.String({ minLength: 1 }),
		subtitle: t.Optional(t.String()),
		imagePath: t.Optional(t.String({ minLength: 1 })),
		year: t.Optional(t.Integer()),
		score: t.Optional(t.Number()),
	},
	{ $id: "SearchResult", additionalProperties: false },
);

export type SearchResult = typeof SearchResultSchema.static;

/**
 * Query for `GET /search`: a mandatory 2–200 character query, optional result
 * type filters (comma-separated or repeated keys) and the shared paging and
 * projection controls.
 */
export const UniversalSearchFiltersSchema = t.Object(
	{
		q: t.String({ minLength: 2, maxLength: 200 }),
		types: t.Optional(EnumListSchema(SEARCH_RESULT_TYPES)),
		...PaginationQuerySchema.properties,
		...FieldsQuerySchema.properties,
	},
	{ $id: "UniversalSearchFilters" },
);

export type UniversalSearchFilters = typeof UniversalSearchFiltersSchema.static;

export const UniversalSearchResponseSchema = PageResponseSchema(SearchResultSchema);

export type UniversalSearchResponse = typeof UniversalSearchResponseSchema.static;

/** A search page whose hits are projected to the fields the caller asked for. */
export type SearchResponse<F extends string = string> = Omit<UniversalSearchResponse, "data"> & {
	data: Array<SelectFields<SearchResult, F>>;
};
