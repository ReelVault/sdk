import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { CatalogFilterOptionSchema, type CatalogFilterOptions, CatalogFilterOptionsSchema } from "./catalog-options";
import {
	CatalogFilterOptionSchema as BarrelCatalogFilterOptionSchema,
	CatalogFilterOptionsSchema as BarrelCatalogFilterOptionsSchema,
} from "./index";

/** `GET /catalog/filter-options`: a literal example exercises every field. */

const iso = "2026-01-01T00:00:00.000Z";

const options: CatalogFilterOptions = {
	genres: [
		{ value: "action", label: "Action", count: 42 },
		{ value: "drama", count: 17 },
	],
	libraries: [
		{ id: "lib-1", name: "Movies", count: 120 },
		{ id: "lib-2", name: "TV Shows", count: 35 },
	],
	years: { min: 1935, max: 2026 },
	decades: [1930, 1940, 2020],
	resolutions: [{ value: "2160p", label: "4K", count: 8 }],
	hdr: [{ value: "hdr10", label: "HDR10", count: 6 }],
	videoCodecs: [{ value: "hevc", count: 20 }],
	audioCodecs: [{ value: "eac3", count: 12 }],
	audioLanguages: [{ value: "en", label: "English", count: 90 }],
	subtitleLanguages: [{ value: "de", label: "German", count: 11 }],
	statuses: [{ value: "Ended", label: "Ended", count: 50 }],
	ratings: { min: 0, max: 10 },
	updatedAt: iso,
};

describe("catalog filter option", () => {
	test("accepts a value with optional label and count", () => {
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action" })).toBe(true);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action", count: 0 })).toBe(true);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action", label: "Action", count: 5 })).toBe(true);
	});

	test("rejects malformed entries", () => {
		expect(Value.Check(CatalogFilterOptionSchema, {})).toBe(false);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "" })).toBe(false);
		expect(Value.Check(CatalogFilterOptionSchema, { value: 7 })).toBe(false);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action", label: 7 })).toBe(false);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action", count: -1 })).toBe(false);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action", count: 1.5 })).toBe(false);
		expect(Value.Check(CatalogFilterOptionSchema, { value: "action", count: "five" })).toBe(false);
	});
});

describe("catalog filter options contract", () => {
	test("accepts the fully populated literal with counts", () => {
		expect(Value.Check(CatalogFilterOptionsSchema, options)).toBe(true);
		expect(options.genres[0]?.count).toBe(42);
		expect(options.years.min).toBe(1935);
		expect(options.ratings.max).toBe(10);
	});

	test("the public type assignment covers every field", () => {
		const everyField: Record<keyof CatalogFilterOptions, unknown> = options;

		expect(Object.keys(everyField).toSorted()).toEqual([
			"audioCodecs",
			"audioLanguages",
			"decades",
			"genres",
			"hdr",
			"libraries",
			"ratings",
			"resolutions",
			"statuses",
			"subtitleLanguages",
			"updatedAt",
			"videoCodecs",
			"years",
		]);
	});

	test("rejects malformed option arrays, libraries, ranges and dates", () => {
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, genres: [{ value: "" }] })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, resolutions: "2160p" })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, libraries: [{ id: "lib-1", name: "Movies" }] })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, libraries: [{ id: "lib-1", name: "Movies", count: "three" }] })).toBe(
			false,
		);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, decades: ["twenty"] })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, years: { min: "nineteen", max: 2026 } })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, years: { min: 1935.5, max: 2026 } })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, ratings: { min: 0 } })).toBe(false);
		expect(Value.Check(CatalogFilterOptionsSchema, { ...options, updatedAt: "yesterday" })).toBe(false);
	});

	test("every block is required", () => {
		const { genres: _omitted, ...withoutGenres } = options;
		expect(Value.Check(CatalogFilterOptionsSchema, withoutGenres)).toBe(false);
	});

	test("the schemas are exported from the common barrel", () => {
		expect(BarrelCatalogFilterOptionSchema).toBe(CatalogFilterOptionSchema);
		expect(BarrelCatalogFilterOptionsSchema).toBe(CatalogFilterOptionsSchema);
	});
});
