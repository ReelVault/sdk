import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	SEARCH_RESULT_TYPES,
	type SearchResult,
	SearchResultSchema,
	type SearchResultType,
	SearchResultTypeSchema,
	type UniversalSearchFilters,
	UniversalSearchFiltersSchema,
	type UniversalSearchResponse,
	UniversalSearchResponseSchema,
} from "./search";

/** Universal search: safe cards, typed filters and the canonical page envelope. */

const movieCard = {
	type: "movie",
	id: "title-1",
	title: "Blade Runner",
	subtitle: "1982 · Ridley Scott",
	imagePath: "/images/title-1/poster",
	year: 1982,
	score: 0.91,
};

describe("search result type", () => {
	test("all eight documented entity kinds are accepted", () => {
		for (const type of SEARCH_RESULT_TYPES) {
			expect(Value.Check(SearchResultTypeSchema, type)).toBe(true);
		}
	});

	test("an unknown or non-string kind is refused", () => {
		expect(Value.Check(SearchResultTypeSchema, "show")).toBe(false);
		expect(Value.Check(SearchResultTypeSchema, 42)).toBe(false);
	});
});

describe("search result card", () => {
	test("a literal card carries only projection data", () => {
		expect(Value.Check(SearchResultSchema, movieCard)).toBe(true);
		expect(Value.Check(SearchResultSchema, { type: "episode", id: "ep-1", title: "Pilot" })).toBe(true);
	});

	test("a raw database row cannot masquerade as a card", () => {
		expect(Value.Check(SearchResultSchema, { ...movieCard, overview: "raw row" })).toBe(false);
		expect(Value.Check(SearchResultSchema, { ...movieCard, stableKey: "raw-key" })).toBe(false);
		expect(Value.Check(SearchResultSchema, { ...movieCard, type: "unknown" })).toBe(false);
		expect(Value.Check(SearchResultSchema, { type: "movie", id: "", title: "No id" })).toBe(false);
	});
});

describe("universal search filters", () => {
	test("a literal query combines text, types, paging and projection", () => {
		expect(
			Value.Check(UniversalSearchFiltersSchema, {
				q: "blade runner",
				types: "movie,tv_show",
				page: 1,
				limit: 24,
				fields: "id,title,imagePath",
			}),
		).toBe(true);
	});

	test("types accept one kind, a comma-separated list or repeated keys", () => {
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "batman" })).toBe(true);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "batman", types: "movie" })).toBe(true);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "batman", types: SEARCH_RESULT_TYPES.join(",") })).toBe(true);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "batman", types: ["movie", "person"] })).toBe(true);
	});

	test("unknown types are refused in both encodings", () => {
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "batman", types: "movie,alien" })).toBe(false);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "batman", types: ["alien"] })).toBe(false);
	});

	test("q must be 2 to 200 characters and is required", () => {
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "ab" })).toBe(true);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "x".repeat(200) })).toBe(true);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "a" })).toBe(false);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "" })).toBe(false);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "x".repeat(201) })).toBe(false);
		expect(Value.Check(UniversalSearchFiltersSchema, {})).toBe(false);
	});

	test("paging and projection use the shared bounds", () => {
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "ab", page: 100_000, limit: 500 })).toBe(true);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "ab", page: 0 })).toBe(false);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "ab", limit: 501 })).toBe(false);
		expect(Value.Check(UniversalSearchFiltersSchema, { q: "ab", fields: "x".repeat(2049) })).toBe(false);
	});
});

describe("universal search response", () => {
	const response = {
		data: [movieCard, { type: "person", id: "person-1", title: "Ridley Scott" }],
		page: 1,
		limit: 24,
		total: 2,
		totalPages: 1,
		hasMore: false,
	};

	test("hits arrive in the canonical page envelope", () => {
		expect(Value.Check(UniversalSearchResponseSchema, response)).toBe(true);

		const { hasMore: _omitted, ...withoutFlag } = response;
		expect(Value.Check(UniversalSearchResponseSchema, withoutFlag)).toBe(false);
		expect(Value.Check(UniversalSearchResponseSchema, { ...response, data: [{ ...movieCard, type: "unknown" }] })).toBe(false);
	});

	test("types compose from the schema and the hand-written literals", () => {
		const type: SearchResultType = "tv_show";
		const result: SearchResult = { type, id: "show-1", title: "The Show" };
		const filters: UniversalSearchFilters = {
			q: "the show",
			types: ["tv_show"],
			page: 1,
			limit: 24,
			fields: "id,title",
		};
		const universalResponse: UniversalSearchResponse = {
			data: [result],
			page: filters.page ?? 1,
			limit: filters.limit ?? 24,
			total: 1,
			totalPages: 1,
			hasMore: false,
		};

		expect(universalResponse.data[0]?.title).toBe("The Show");
		expect(SEARCH_RESULT_TYPES).toContain(type);
	});
});
