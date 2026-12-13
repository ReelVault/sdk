import type { Static, TSchema } from "@sinclair/typebox";
import { t } from "elysia/type-system";
import { PaginationMetaSchema } from "../pagination";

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
 * Canonical 1.4.0 list envelope. `F` types the `facets` block: pass a schema
 * built from the resource's facet names to `PageResponseSchema` and the type
 * follows. `total` stays numeric (the legacy offset envelope is unchanged).
 */
export interface Page<T, F = never> {
	data: T[];
	page: number;
	limit: number;
	total: number;
	totalPages: number;
	nextCursor?: string | undefined;
	hasMore: boolean;
	facets?: F | undefined;
	/** Whole-result group counts; only sent by grouped metadata lists. */
	groups?: CatalogGroup[] | undefined;
}

type PageSchemaStatic<T extends TSchema, F extends TSchema> = TSchema & {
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
 * Canonical 1.4.0 list envelope. `hasMore` is required on every page and
 * `facets` carries typed per-resource counts; `groups` is only sent by grouped
 * metadata lists. `extras` adds resource-specific counts or state without
 * changing the envelope.
 * Pass `facets` as the third argument to type the facet block; otherwise it
 * defaults to `FacetResultsSchema`.
 */
export function PageResponseSchema<T extends TSchema, F extends TSchema = typeof FacetResultsSchema>(
	item: T,
	extras?: Record<string, TSchema>,
	facets?: F,
) {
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
