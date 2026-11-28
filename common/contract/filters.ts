import { t } from "elysia";

/** Repeated query keys or a comma-separated value; a filter accepts up to 50 ids. */
export const IdListSchema = t.Union([t.String({ minLength: 1 }), t.Array(t.String({ minLength: 1 }), { maxItems: 50 })]);

export type IdList = typeof IdListSchema.static;

/** Query strings carry booleans as literals, so `false` cannot be lost as a missing value. */
export const BooleanFilterSchema = t.Union([t.Boolean(), t.Literal("true"), t.Literal("false")]);

export type BooleanFilter = typeof BooleanFilterSchema.static;

/** ISO 8601 bounds; either side may be open and the server rejects `from > to`. */
export const DateRangeSchema = t.Object({
	from: t.Optional(t.String({ format: "date-time" })),
	to: t.Optional(t.String({ format: "date-time" })),
});

export type DateRange = typeof DateRangeSchema.static;

/** Inclusive numeric bounds; either side may be open and the server rejects `min > max`. */
export const NumberRangeSchema = t.Object({
	min: t.Optional(t.Number()),
	max: t.Optional(t.Number()),
});

export type NumberRange = typeof NumberRangeSchema.static;

const NameListSchema = t.Union([t.String({ minLength: 1 }), t.Array(t.String({ minLength: 1 }), { maxItems: 10 })]);

/** Facets to return counts for, at most 10; each facet excludes its own filter. */
export const FacetQuerySchema = t.Object({
	facets: t.Optional(NameListSchema),
});

export type FacetQuery = typeof FacetQuerySchema.static;

/** Free-text search; every resource declares the columns its `q` searches. */
export const SearchQuerySchema = t.Object({
	q: t.Optional(t.String({ maxLength: 200 })),
});

export type SearchQuery = typeof SearchQuerySchema.static;

/** Computed blocks (`state`, `actions`) and heavy relations, at most 10. */
export const IncludeQuerySchema = t.Object({
	include: t.Optional(NameListSchema),
});

export type IncludeQuery = typeof IncludeQuerySchema.static;
