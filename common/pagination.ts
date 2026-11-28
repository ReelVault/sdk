import { type Static, type TSchema, t } from "elysia";
import {
	type FacetQuery,
	FacetQuerySchema,
	FieldsQuerySchema,
	type IncludeQuery,
	IncludeQuerySchema,
	type SearchQuery,
	SearchQuerySchema,
} from "./contract/filters";
import type { FieldsQuery } from "./fields";

/** Offset pagination query — `page`/`limit` only; cursor endpoints use `CursorPaginationQuery`. */
export interface PaginationQuery {
	page?: number | undefined;
	limit?: number | undefined;
}

/**
 * Query for endpoints that honor keyset cursors (`GET /v1/metadata`,
 * `GET /v1/me/watched-history`). Supplying `cursor` switches the server to
 * cursor mode and resets `page` to 1.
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

/** Flat offset response envelope — meta first, then the page rows. */
export interface PaginatedResponse<T> {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
	data: T[];
	/** Optional until every server list route sends it; 1.4.0 final makes it required. */
	hasMore?: boolean;
	/** Opaque keyset cursor; absent on the last page. */
	nextCursor?: string;
}

/** Compatibility alias for cursor callers: `PaginatedResponse` now carries `nextCursor` as well. */
export type CursorPaginatedResponse<T> = PaginatedResponse<T>;

/**
 * Shared pagination meta object: flat list envelopes and flat admin page
 * envelopes both derive their four counter fields from this definition.
 * `hasMore` is optional while the server is still being migrated; 1.4.0 final
 * makes it required once every list endpoint sends it.
 */
export const PaginationMetaSchema = t.Object({
	page: t.Integer({ minimum: 1 }),
	limit: t.Integer({ minimum: 1 }),
	total: t.Integer({ minimum: 0 }),
	totalPages: t.Integer({ minimum: 0 }),
	hasMore: t.Optional(t.Boolean()),
});

export type PaginationMeta = typeof PaginationMetaSchema.static;

/** Bounded offset paging: `page` up to 100k and `limit` up to 500. */
export const PaginationQuerySchema = t.Object({
	page: t.Optional(t.Integer({ minimum: 1, maximum: 100_000 })),
	limit: t.Optional(t.Integer({ minimum: 1, maximum: 500 })),
});

export type PaginationQueryContract = typeof PaginationQuerySchema.static;

/** Opaque keyset cursor, bounded so it cannot be used as an unbounded blob. */
export const CursorQuerySchema = t.Object({
	cursor: t.Optional(t.String({ minLength: 1, maxLength: 512 })),
});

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
