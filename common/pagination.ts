import { t } from "elysia";
import type { FacetQuery, IncludeQuery, SearchQuery } from "./contract/filters";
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
