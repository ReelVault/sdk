import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
	BooleanFilterSchema,
	DateRangeSchema,
	FacetQuerySchema,
	IdListSchema,
	IncludeQuerySchema,
	NumberRangeSchema,
	SearchQuerySchema,
} from "./filters";

/** Shared filter primitives for the 1.4.0 list contract. */

const ids = (count: number) => Array.from({ length: count }, (_, index) => `id-${index}`);

describe("id lists", () => {
	test("a single id and a repeated list of up to 50 ids are accepted", () => {
		expect(Value.Check(IdListSchema, "id-1")).toBe(true);
		expect(Value.Check(IdListSchema, ids(50))).toBe(true);
	});

	test("an over-long list and an empty id are refused", () => {
		expect(Value.Check(IdListSchema, ids(51))).toBe(false);
		expect(Value.Check(IdListSchema, "")).toBe(false);
		expect(Value.Check(IdListSchema, 42)).toBe(false);
	});
});

describe("boolean filters", () => {
	test("only real booleans and the two query literals are accepted", () => {
		expect(Value.Check(BooleanFilterSchema, true)).toBe(true);
		expect(Value.Check(BooleanFilterSchema, false)).toBe(true);
		expect(Value.Check(BooleanFilterSchema, "true")).toBe(true);
		expect(Value.Check(BooleanFilterSchema, "false")).toBe(true);
	});

	test("other dialect values are refused so false is never dropped", () => {
		expect(Value.Check(BooleanFilterSchema, "yes")).toBe(false);
		expect(Value.Check(BooleanFilterSchema, "0")).toBe(false);
		expect(Value.Check(BooleanFilterSchema, null)).toBe(false);
	});
});

describe("ranges", () => {
	test("date bounds are ISO 8601 and either side may be open", () => {
		expect(Value.Check(DateRangeSchema, {})).toBe(true);
		expect(Value.Check(DateRangeSchema, { from: "2026-01-01T00:00:00.000Z" })).toBe(true);
		expect(Value.Check(DateRangeSchema, { from: "2026-01-01T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" })).toBe(true);
	});

	test("a malformed date or a non-string bound is refused", () => {
		expect(Value.Check(DateRangeSchema, { from: "yesterday" })).toBe(false);
		expect(Value.Check(DateRangeSchema, { to: 1767225600000 })).toBe(false);
	});

	test("numeric bounds are numbers and either side may be open", () => {
		expect(Value.Check(NumberRangeSchema, {})).toBe(true);
		expect(Value.Check(NumberRangeSchema, { min: 0 })).toBe(true);
		expect(Value.Check(NumberRangeSchema, { min: 1.5, max: 10 })).toBe(true);
		expect(Value.Check(NumberRangeSchema, { max: "10" })).toBe(false);
	});
});

describe("list query controls", () => {
	test("facets and include take repeated names or a comma-separated value, at most 10", () => {
		const ten = Array.from({ length: 10 }, (_, index) => `facet-${index}`);

		expect(Value.Check(FacetQuerySchema, {})).toBe(true);
		expect(Value.Check(FacetQuerySchema, { facets: "genre" })).toBe(true);
		expect(Value.Check(FacetQuerySchema, { facets: ten })).toBe(true);
		expect(Value.Check(FacetQuerySchema, { facets: [...ten, "extra"] })).toBe(false);
		expect(Value.Check(IncludeQuerySchema, { include: ["state", "actions"] })).toBe(true);
		expect(Value.Check(IncludeQuerySchema, { include: [...ten, "extra"] })).toBe(false);
	});

	test("search text is optional and bounded", () => {
		expect(Value.Check(SearchQuerySchema, {})).toBe(true);
		expect(Value.Check(SearchQuerySchema, { q: "blade runner" })).toBe(true);
		expect(Value.Check(SearchQuerySchema, { q: "x".repeat(201) })).toBe(false);
	});
});
