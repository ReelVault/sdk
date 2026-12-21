import type { Static, TSchema } from "@sinclair/typebox";

import { t } from "../schema-t";
import type { FieldsQuery } from "./fields";
import {
	type FacetQuery,
	FacetQuerySchema,
	FieldsQuerySchema,
	type IncludeQuery,
	IncludeQuerySchema,
	type SearchQuery,
	SearchQuerySchema,
} from "./filters";

/** Offset pagination query — `page`/`limit` only; cursor endpoints use `CursorPaginationQuery`. */
export interface PaginationQuery {
	page?: number | undefined;
	limit?: number | undefined;
}

/**
 * Query for endpoints that honor keyset cursors (`GET /v1/metadata`,
 * `GET /v1/me/watched-history` and the catalog lists: genres, keywords,
 * companies, collections, people, seasons and episodes). Supplying `cursor`
 * switches the server to cursor mode; combining it with `page` > 1 is refused
 * as a validation error — omit `page` or send `page=1`, which names the same
 * first page. The `nextCursor` of any page, offset or cursor, continues from
 * its last row.
 */
export interface CursorPaginationQuery extends PaginationQuery {
	cursor?: string | undefined;
}

/**
 * One query shape for every list route: paging, keyset cursor, projection,
 * resource-specific filters (`F`) and sorting (`S`). `q`, `include` and `facets`
 * stay optional so a caller only sends the controls its endpoint supports.
 */
export type ListQuery<F, S> = PaginationQuery & CursorPaginationQuery & FieldsQuery & FacetQuery & IncludeQuery & SearchQuery & F & S;

export interface PaginationConfig {
	page: number;
	limit: number;
	offset: number;
}

/**
 * Internal pagination counters shared by every named page schema: they compose
 * this fragment with their own `data` and extras, so the counters (including
 * the required `hasMore` flag) are defined once. It is not itself an envelope —
 * the single public paginated envelope is `Page` (`./page`); `total` is `null`
 * in cursor mode, where no whole-result count is computed.
 */
export const PaginationMetaSchema = t.Object(
	{
		page: t.Integer({ minimum: 1 }),
		limit: t.Integer({ minimum: 1 }),
		total: t.Nullable(t.Integer({ minimum: 0 })),
		totalPages: t.Integer({ minimum: 0 }),
		hasMore: t.Boolean(),
	},
	{ $id: "PaginationMeta" },
);

export type PaginationMeta = typeof PaginationMetaSchema.static;

/**
 * Bounded offset paging: `page` up to 100k and `limit` up to 500. Servers also
 * cap the computed row offset (10,000 rows by default) and reject pages past it;
 * the per-field maxima cannot encode that cross-field rule, so clients that read
 * deeper should send `cursor` instead of a large `page`.
 */
export const PaginationQuerySchema = t.Object(
	{
		page: t.Optional(t.IntegerString({ minimum: 1, maximum: 100_000 })),
		limit: t.Optional(t.IntegerString({ minimum: 1, maximum: 500 })),
	},
	{ $id: "PaginationQuery" },
);

export type PaginationQueryContract = typeof PaginationQuerySchema.static;

/** Opaque keyset cursor, bounded so it cannot be used as an unbounded blob. */
export const CursorQuerySchema = t.Object(
	{
		cursor: t.Optional(t.String({ minLength: 1, maxLength: 512 })),
	},
	{ $id: "CursorQuery" },
);

export type CursorQuery = typeof CursorQuerySchema.static;

const EmptyQueryProperties = t.Object({});

export interface ListQuerySchemaOptions<F extends TSchema = typeof EmptyQueryProperties, S extends TSchema = typeof EmptyQueryProperties> {
	filters?: F | undefined;
	sorting?: S | undefined;
}

export type ListQuerySchemaStatic<F extends TSchema, S extends TSchema> = TSchema & {
	static: ListQuery<Static<F>, Static<S>>;
};

/** `t.Composite` is typed by its input array, not by the resource schemas; reclaim it here. */
function assertListQuerySchema<F extends TSchema, S extends TSchema>(
	_schema: TSchema,
	_witness?: ListQuerySchemaOptions<F, S>,
): asserts _schema is ListQuerySchemaStatic<F, S> {
	// Type-level narrowing of a runtime-composed object schema.
}

/**
 * Validatable / OpenAPI-ready form of `ListQuery`. The server passes its
 * resource-specific filters and sorting schemas; without them the shared
 * controls (paging, cursor, `fields`, `q`, `include`, `facets`) still validate.
 */
export function ListQuerySchema<F extends TSchema = typeof EmptyQueryProperties, S extends TSchema = typeof EmptyQueryProperties>(
	options?: ListQuerySchemaOptions<F, S>,
): ListQuerySchemaStatic<F, S> {
	const schema = t.Composite([
		PaginationQuerySchema,
		CursorQuerySchema,
		FieldsQuerySchema,
		FacetQuerySchema,
		IncludeQuerySchema,
		SearchQuerySchema,
		options?.filters ?? EmptyQueryProperties,
		options?.sorting ?? EmptyQueryProperties,
	]);

	assertListQuerySchema<F, S>(schema, options);
	return schema;
}
