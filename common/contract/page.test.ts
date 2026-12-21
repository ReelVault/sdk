import { describe, expect, test } from "bun:test";

import type { Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import { type MetadataFilters, MetadataFiltersSchema, type MetadataSorting, MetadataSortingSchema } from "../metadata.types";
import { t } from "../schema-t";
import {
	FacetBucketSchema,
	FacetResultSchema,
	FacetResultsSchema,
	type Page,
	PageResponseSchema,
	type RelationPage,
	RelationPageSchema,
} from "./page";
import { CursorQuerySchema, type ListQuery, ListQuerySchema, PaginationMetaSchema, PaginationQuerySchema } from "./pagination";
import type { SortQuery } from "./sorting";

/** The single page envelope shares its required counters with every named page schema. */

const item = t.Object({ id: t.String() });

const page = {
	data: [{ id: "title-1" }],
	page: 1,
	limit: 24,
	total: 30,
	totalPages: 2,
	hasMore: true,
	nextCursor: "opaque-cursor",
};

describe("canonical page envelope", () => {
	const PageSchema = PageResponseSchema(item);

	test("a page carries counters, data and the required hasMore flag", () => {
		expect(Value.Check(PageSchema, page)).toBe(true);

		const { nextCursor: _omitted, ...withoutCursor } = page;
		expect(Value.Check(PageSchema, withoutCursor)).toBe(true);
		expect(Value.Check(PageSchema, { ...page, total: null })).toBe(true);
		expect(Value.Check(PageSchema, { ...page, facets: { genre: { action: { value: "action", count: 5 } } } })).toBe(true);
	});

	test("an empty last page is valid, but a missing flag, data or counter is not", () => {
		expect(Value.Check(PageSchema, { ...page, data: [], total: 0, totalPages: 0, hasMore: false })).toBe(true);

		const { hasMore: _omitted, ...withoutFlag } = page;
		expect(Value.Check(PageSchema, withoutFlag)).toBe(false);
		expect(Value.Check(PageSchema, { ...page, hasMore: "true" })).toBe(false);
		const { data: _data, ...withoutData } = page;
		expect(Value.Check(PageSchema, withoutData)).toBe(false);
		expect(Value.Check(PageSchema, { ...page, page: 0 })).toBe(false);
		expect(Value.Check(PageSchema, { ...page, total: -1 })).toBe(false);
	});

	test("extras become required fields alongside the standard envelope", () => {
		const WithSelection = PageResponseSchema(item, { selected: t.Integer({ minimum: 0 }) });

		expect(Value.Check(WithSelection, { ...page, selected: 3 })).toBe(true);
		expect(Value.Check(WithSelection, page)).toBe(false);
		expect(Value.Check(WithSelection, { ...page, selected: -1 })).toBe(false);
	});
});

describe("typed facet results", () => {
	const bucket = { value: "action", label: "Action", count: 5, exhaustive: true };

	test("a bucket needs a value and a non-negative count", () => {
		expect(Value.Check(FacetBucketSchema, bucket)).toBe(true);
		expect(Value.Check(FacetBucketSchema, { value: "action", count: 0 })).toBe(true);
		expect(Value.Check(FacetBucketSchema, { value: "action" })).toBe(false);
		expect(Value.Check(FacetBucketSchema, { value: "action", count: -1 })).toBe(false);
		expect(Value.Check(FacetBucketSchema, { value: "action", count: 1.5 })).toBe(false);
		expect(Value.Check(FacetBucketSchema, { ...bucket, label: 7 })).toBe(false);
		expect(Value.Check(FacetBucketSchema, { ...bucket, exhaustive: "true" })).toBe(false);
	});

	test("a facet result is a record of buckets, and a page holds a record of facet results", () => {
		const result = { action: bucket, drama: { value: "drama", count: 2 } };

		expect(Value.Check(FacetResultSchema, result)).toBe(true);
		expect(Value.Check(FacetResultSchema, { action: { value: "action" } })).toBe(false);
		expect(Value.Check(FacetResultSchema, { action: 3 })).toBe(false);

		const facets = { genre: result };

		expect(Value.Check(FacetResultsSchema, facets)).toBe(true);
		expect(Value.Check(FacetResultsSchema, { genre: { action: { value: "action" } } })).toBe(false);

		const typedPage: Page<{ id: string }, { genre: typeof result }> = { ...page, facets };

		expect(typedPage.facets?.genre.action.count).toBe(5);
	});

	test("the third PageResponseSchema argument types the facets block", () => {
		const TypedPage = PageResponseSchema(item, {}, t.Object({ genre: FacetResultSchema }));
		const facets = { genre: { action: bucket } };

		expect(Value.Check(TypedPage, { ...page, facets })).toBe(true);
		expect(Value.Check(TypedPage, { ...page, facets: { genre: { action: { value: "action" } } } })).toBe(false);
		expect(Value.Check(TypedPage, { ...page, facets: { year: { "2026": bucket } } })).toBe(false);
		expect(Value.Check(TypedPage, page)).toBe(true);
	});
});

describe("relation page fragment", () => {
	const fragmentSchema = RelationPageSchema(item);
	const fragment: RelationPage<{ id: string }> = { data: [{ id: "title-1" }], hasMore: true };

	test("a fragment carries only data and hasMore — no paging counters", () => {
		expect(Value.Check(fragmentSchema, fragment)).toBe(true);
		expect(Value.Check(fragmentSchema, { data: [{ id: "title-1" }] })).toBe(false);
		expect(Object.keys(fragmentSchema.properties).toSorted()).toEqual(["data", "hasMore"]);
	});
});

describe("pagination meta", () => {
	const meta = { page: 1, limit: 24, total: 1, totalPages: 1, hasMore: false };

	test("the shared meta requires the hasMore flag and allows a null total in cursor mode", () => {
		const cursorPage: Page<{ id: string }> = { data: [], page: 1, limit: 24, total: null, totalPages: 0, hasMore: false };
		expect(cursorPage.total).toBeNull();
		expect(Value.Check(PaginationMetaSchema, meta)).toBe(true);
		expect(Value.Check(PaginationMetaSchema, { ...meta, total: null })).toBe(true);
	});

	test("meta missing hasMore is rejected", () => {
		const { hasMore: _omitted, ...withoutFlag } = meta;

		expect(Value.Check(PaginationMetaSchema, withoutFlag)).toBe(false);
	});
});

describe("list query", () => {
	test("combines paging, cursor, projection, filters, sorting and optional controls", () => {
		const query: ListQuery<{ genreIds?: string | string[] }, SortQuery> = {
			page: 1,
			limit: 24,
			cursor: "opaque-cursor",
			fields: "id,title",
			genreIds: ["genre-1"],
			sortBy: "title",
			sortOrder: "asc",
			q: "blade runner",
			include: ["state", "actions"],
			facets: "genre",
		};

		expect(query.cursor).toBe("opaque-cursor");
		expect(query.facets).toBe("genre");
	});

	test("the schema validates the same controls and caps paging", () => {
		const schema = ListQuerySchema();
		const query = {
			page: 1,
			limit: 500,
			cursor: "opaque-cursor",
			fields: "id,title",
			q: "blade runner",
			include: ["state", "actions"],
			facets: "genre",
			sortBy: "title",
			sortOrder: "asc",
		};

		expect(Value.Check(schema, {})).toBe(true);
		expect(Value.Check(schema, query)).toBe(true);
		expect(Value.Check(schema, { ...query, page: 100_000 })).toBe(true);
		expect(Value.Check(schema, { ...query, page: 0 })).toBe(false);
		expect(Value.Check(schema, { ...query, page: 100_001 })).toBe(false);
		expect(Value.Check(schema, { ...query, limit: 501 })).toBe(false);
		expect(Value.Check(schema, { ...query, fields: "x".repeat(2049) })).toBe(false);
		expect(Value.Check(schema, { ...query, q: "x".repeat(201) })).toBe(false);
		expect(Value.Check(schema, { ...query, facets: Array.from({ length: 11 }, (_, i) => `f-${i}`) })).toBe(false);
		expect(Value.Check(schema, { ...query, include: Array.from({ length: 11 }, (_, i) => `i-${i}`) })).toBe(false);
		expect(Value.Check(schema, { ...query, cursor: "x".repeat(513) })).toBe(false);
	});

	test("paging and cursor schemas carry the documented literal bounds", () => {
		expect(Value.Check(PaginationQuerySchema, { page: 1, limit: 500 })).toBe(true);
		expect(Value.Check(PaginationQuerySchema, { limit: 0 })).toBe(false);
		expect(Value.Check(CursorQuerySchema, { cursor: "c" })).toBe(true);
		expect(Value.Check(CursorQuerySchema, { cursor: "" })).toBe(false);
	});

	test("server-provided filters and sorting compose into the query schema", () => {
		const schema = ListQuerySchema({ filters: MetadataFiltersSchema, sorting: MetadataSortingSchema });
		const schemaValue: Static<typeof schema> = {};
		const viaSchema: ListQuery<MetadataFilters, MetadataSorting> = schemaValue;
		const query: ListQuery<MetadataFilters, MetadataSorting> = {
			page: 1,
			limit: 24,
			genreMode: "all",
			excludeGenreIds: "18,80",
			sortBy: "title",
			sortOrder: "asc",
		};

		expect(viaSchema).toEqual({});
		expect(Value.Check(schema, query)).toBe(true);
		expect(Value.Check(schema, { ...query, genreMode: "none" })).toBe(false);
		expect(Value.Check(schema, { ...query, sortBy: "unknown" })).toBe(false);
		expect(query.genreMode).toBe("all");
	});
});
