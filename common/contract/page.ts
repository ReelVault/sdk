import type { Static, TSchema } from "@sinclair/typebox";

import { t } from "../schema-t";
import { PaginationMetaSchema } from "./pagination";

/** One group of a grouped catalog page; counts cover the whole filtered result, not just the page. */
export const CatalogGroupSchema = t.Object(
	{
		key: t.String(),
		label: t.String(),
		count: t.Integer({ minimum: 0 }),
	},
	{ $id: "CatalogGroup" },
);

export type CatalogGroup = typeof CatalogGroupSchema.static;

/** One bucket of a facet count: the value, its optional display label and the count. */
export const FacetBucketSchema = t.Object(
	{
		value: t.String({ minLength: 1 }),
		label: t.Optional(t.String()),
		count: t.Integer({ minimum: 0 }),
		exhaustive: t.Optional(t.Boolean()),
	},
	{ $id: "FacetBucket" },
);

export type FacetBucket = typeof FacetBucketSchema.static;

/** A single facet result: values mapped to their buckets. */
export const FacetResultSchema = t.Record(t.String(), FacetBucketSchema, { $id: "FacetResult" });

export type FacetResult = typeof FacetResultSchema.static;

/** All facets of a page, keyed by facet name. This is the default `facets` schema. */
export const FacetResultsSchema = t.Record(t.String(), FacetResultSchema, { $id: "FacetResults" });

export type FacetResults = typeof FacetResultsSchema.static;

/**
 * The single public paginated envelope. `F` types the `facets` block: pass a
 * schema built from the resource's facet names to `PageResponseSchema` and the
 * type follows. `total` is `null` in cursor mode, where no whole-result count
 * is computed; offset pages always carry the count.
 */
export interface Page<T, F = never> {
	data: T[];
	page: number;
	limit: number;
	total: number | null;
	totalPages: number;
	nextCursor?: string | undefined;
	hasMore: boolean;
	facets?: F | undefined;
	/** Whole-result group counts; only sent by grouped metadata lists. */
	groups?: CatalogGroup[] | undefined;
}

/**
 * A relation include fragment: the first bounded slice of a relation that has
 * its own route, embedded in the owning resource. It is deliberately not a
 * `Page`: it carries no paging position or whole-result counters of its own —
 * `hasMore` only tells the caller to follow the relation's own route for the
 * rest — so the server sends `{ data, hasMore }` and nothing else.
 */
export interface RelationPage<T> {
	data: T[];
	hasMore: boolean;
}

/** Schema form of `RelationPage`; see the type for why fragments stay counters-free. */
export const RelationPageSchema = <T extends TSchema>(item: T) => t.Object({ data: t.Array(item), hasMore: t.Boolean() });

/**
 * The schema type returned by {@link PageResponseSchema}: a plain `TSchema`
 * whose static type is exactly `Page<Static<T>, Static<F>>` — including
 * `nextCursor?: string | undefined` under `exactOptionalPropertyTypes`.
 * Exported (and used as the function's explicit return type) so the built
 * declarations preserve it instead of intersecting the `TObject` schema's
 * own inferred static type, which spells optional properties without the
 * `| undefined` and so mismatches a service returning `Page<T>`.
 */
export type PageSchemaStatic<T extends TSchema, F extends TSchema> = TSchema & {
	static: Page<Static<T>, Static<F>>;
};

/** `t.Object` cannot derive the `Page<T, F>` alias from its composed properties. */
function assertPageSchema<T extends TSchema, F extends TSchema>(
	_schema: TSchema,
	_witness?: Page<Static<T>, Static<F>>,
): asserts _schema is PageSchemaStatic<T, F> {
	// Type-level narrowing of the runtime-built page schema.
}

/**
 * The single public paginated envelope schema. `hasMore` is required on every
 * page, `total` is `null` in cursor mode, and `facets` carries typed
 * per-resource counts; `groups` is only sent by grouped metadata lists.
 * `extras` adds resource-specific counts or state without changing the
 * envelope. Pass `facets` as the third argument to type the facet block;
 * otherwise it defaults to `FacetResultsSchema`.
 */
export function PageResponseSchema<T extends TSchema, F extends TSchema = typeof FacetResultsSchema>(
	item: T,
	extras?: Record<string, TSchema>,
	facets?: F,
): PageSchemaStatic<T, F> {
	const schema = t.Object({
		data: t.Array(item, { default: [] }),
		...PaginationMetaSchema.properties,
		nextCursor: t.Optional(t.String()),
		facets: t.Optional(facets ?? FacetResultsSchema),
		groups: t.Optional(t.Array(CatalogGroupSchema)),
		...extras,
	});

	assertPageSchema<T, F>(schema);
	return schema;
}
