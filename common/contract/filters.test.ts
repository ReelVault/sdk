import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
	BooleanFilterSchema,
	DateRangeSchema,
	type EnumFilter,
	EnumFilterSchema,
	type EnumList,
	EnumListSchema,
	type ExcludeKey,
	type ExcludeQuery,
	ExcludeQuerySchema,
	FacetQuerySchema,
	type FieldsQueryContract,
	FieldsQuerySchema,
	IdListSchema,
	IdQuerySchema,
	IncludeQuerySchema,
	ModeQuerySchema,
	NameListSchema,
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

	test("the bounded query form caps 50 ids of 128 characters in both encodings", () => {
		const fiftyIds = Array.from({ length: 50 }, (_, index) => `${index}`.padStart(3, "0"));

		expect(Value.Check(IdQuerySchema, "id-1")).toBe(true);
		expect(Value.Check(IdQuerySchema, fiftyIds.join(","))).toBe(true);
		expect(Value.Check(IdQuerySchema, fiftyIds)).toBe(true);
		expect(Value.Check(IdQuerySchema, [...fiftyIds, "extra"])).toBe(false);
		expect(Value.Check(IdQuerySchema, [...fiftyIds.slice(0, 49), "x".repeat(129)])).toBe(false);
		expect(Value.Check(IdQuerySchema, "a,,b")).toBe(false);
		expect(Value.Check(IdQuerySchema, "")).toBe(false);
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

describe("name lists", () => {
	const tenNames = Array.from({ length: 10 }, (_, index) => `name-${index}`);
	const sixtyFour = "n".repeat(64);

	test("single names, ten names and a bounded comma-separated list are accepted", () => {
		expect(Value.Check(NameListSchema, "genre")).toBe(true);
		expect(Value.Check(NameListSchema, tenNames)).toBe(true);
		expect(Value.Check(NameListSchema, tenNames.join(","))).toBe(true);
		expect(Value.Check(NameListSchema, sixtyFour)).toBe(true);
		expect(Value.Check(NameListSchema, Array.from({ length: 10 }, () => sixtyFour).join(","))).toBe(true);
	});

	test("eleven names, over-long names and malformed comma values are refused", () => {
		expect(Value.Check(NameListSchema, [...tenNames, "extra"])).toBe(false);
		expect(Value.Check(NameListSchema, [...tenNames, "extra"].join(","))).toBe(false);
		expect(Value.Check(NameListSchema, `${sixtyFour}x`)).toBe(false);
		expect(Value.Check(NameListSchema, ["genre", `${sixtyFour}x`])).toBe(false);
		expect(Value.Check(NameListSchema, "a,,b")).toBe(false);
		expect(Value.Check(NameListSchema, "bad name")).toBe(false);
		expect(Value.Check(NameListSchema, "")).toBe(false);
	});
});

describe("mode filter", () => {
	test("multi-value mode is only any or all", () => {
		expect(Value.Check(ModeQuerySchema, {})).toBe(true);
		expect(Value.Check(ModeQuerySchema, { mode: "any" })).toBe(true);
		expect(Value.Check(ModeQuerySchema, { mode: "all" })).toBe(true);
	});

	test("unknown and non-string modes are refused", () => {
		expect(Value.Check(ModeQuerySchema, { mode: "none" })).toBe(false);
		expect(Value.Check(ModeQuerySchema, { mode: true })).toBe(false);
	});
});

describe("enum filters", () => {
	const values = ["red", "green", "blue"] as const;
	const single = EnumFilterSchema(values);
	const list = EnumListSchema(values);

	test("a single enum accepts only the declared literals", () => {
		expect(Value.Check(single, "red")).toBe(true);
		expect(Value.Check(single, "green")).toBe(true);
		expect(Value.Check(single, "yellow")).toBe(false);
		expect(Value.Check(single, 42)).toBe(false);

		const red: EnumFilter<typeof values> = "red";

		expect(red).toBe("red");
	});

	test("an enum list accepts repeated keys or comma values, at most ten", () => {
		const ten = Array.from({ length: 10 }, () => "red");

		expect(Value.Check(list, "red")).toBe(true);
		expect(Value.Check(list, "red,green,blue")).toBe(true);
		expect(Value.Check(list, ["red", "blue"])).toBe(true);
		expect(Value.Check(list, ten)).toBe(true);
		expect(Value.Check(list, ten.join(","))).toBe(true);

		const colors: EnumList<typeof values> = ["red", "blue"];

		expect(colors).toHaveLength(2);
	});

	test("unknown values and over-long enum lists are refused", () => {
		expect(Value.Check(list, "red,yellow")).toBe(false);
		expect(Value.Check(list, ["red", "yellow"])).toBe(false);
		expect(
			Value.Check(
				list,
				Array.from({ length: 11 }, () => "red"),
			),
		).toBe(false);
		expect(Value.Check(list, Array.from({ length: 11 }, () => "red").join(","))).toBe(false);
		expect(Value.Check(list, "")).toBe(false);
		expect(Value.Check(list, "red,,blue")).toBe(false);
	});

	test("regex metacharacters in enum values are escaped", () => {
		const coded = EnumListSchema(["c++", "c#"] as const);

		expect(Value.Check(coded, "c++")).toBe(true);
		expect(Value.Check(coded, "c#")).toBe(true);
		expect(Value.Check(coded, "c++c#")).toBe(false);
	});
});

describe("exclude filters", () => {
	const schema = ExcludeQuerySchema("genre", "library");

	test("generates bounded exclude<Field>Ids keys", () => {
		expect(Value.Check(schema, {})).toBe(true);
		expect(Value.Check(schema, { excludeGenreIds: "18,80", excludeLibraryIds: ["lib-1"] })).toBe(true);

		const key: ExcludeKey<"genre"> = "excludeGenreIds";
		const excluded: ExcludeQuery<readonly ["genre", "library"]> = { [key]: "18,80" };

		expect(excluded.excludeGenreIds).toBe("18,80");
	});

	test("refuses unbounded id lists and non-list values", () => {
		expect(Value.Check(schema, { excludeGenreIds: ids(51) })).toBe(false);
		expect(Value.Check(schema, { excludeGenreIds: 42 })).toBe(false);
		expect(Value.Check(schema, { excludeLibraryIds: ["x".repeat(129)] })).toBe(false);
	});
});

describe("fields query", () => {
	test("field projection is bounded at 2048 characters", () => {
		expect(Value.Check(FieldsQuerySchema, {})).toBe(true);
		expect(Value.Check(FieldsQuerySchema, { fields: "id,title" })).toBe(true);
		expect(Value.Check(FieldsQuerySchema, { fields: "x".repeat(2048) })).toBe(true);
		const fields: FieldsQueryContract = { fields: "id" };

		expect(fields.fields).toBe("id");
	});

	test("an empty or over-long projection is refused", () => {
		expect(Value.Check(FieldsQuerySchema, { fields: "" })).toBe(false);
		expect(Value.Check(FieldsQuerySchema, { fields: "x".repeat(2049) })).toBe(false);
		expect(Value.Check(FieldsQuerySchema, { fields: 42 })).toBe(false);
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
