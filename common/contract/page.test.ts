import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { t } from "elysia";
import { PaginatedResponseSchema } from "../api";
import { type ListQuery, PaginationMetaSchema } from "../pagination";
import type { SortQuery } from "../sorting";
import { PageResponseSchema } from "./page";

/** The 1.4.0 page envelope is stricter than the legacy paginated response. */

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
		expect(Value.Check(PageSchema, { ...page, facets: { genre: { values: [], exhaustive: true } } })).toBe(true);
	});

	test("an empty last page is valid, but a missing flag, data or counter is not", () => {
		expect(Value.Check(PageSchema, { ...page, data: [], total: 0, totalPages: 0, hasMore: false })).toBe(true);

		const { hasMore: _omitted, ...withoutFlag } = page;
		expect(Value.Check(PageSchema, withoutFlag)).toBe(false);
		expect(Value.Check(PageSchema, { ...page, hasMore: "true" })).toBe(false);
		const { data: _data, ...withoutData } = page;
		expect(Value.Check(PageSchema, withoutData)).toBe(false);
		expect(Value.Check(PageSchema, { ...page, page: 0 })).toBe(false);
	});

	test("extras become required fields alongside the standard envelope", () => {
		const WithSelection = PageResponseSchema(item, { selected: t.Integer({ minimum: 0 }) });

		expect(Value.Check(WithSelection, { ...page, selected: 3 })).toBe(true);
		expect(Value.Check(WithSelection, page)).toBe(false);
		expect(Value.Check(WithSelection, { ...page, selected: -1 })).toBe(false);
	});
});

describe("legacy paginated envelope", () => {
	test("the shared meta accepts pages with or without hasMore until the server migration lands", () => {
		const legacyMeta = { page: 1, limit: 24, total: 1, totalPages: 1 };

		expect(Value.Check(PaginationMetaSchema, legacyMeta)).toBe(true);
		expect(Value.Check(PaginationMetaSchema, { ...legacyMeta, hasMore: false })).toBe(true);
		expect(Value.Check(PaginatedResponseSchema(item), { ...legacyMeta, data: [{ id: "title-1" }] })).toBe(true);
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
});
