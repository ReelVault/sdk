import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { SeasonByIdResponseSchema, SeasonListItemSchema, SeasonProgressSchema } from "./season.types";

/** The season core row the server sends without any `include` fragment. */
const season = {
	id: "season-1",
	stableKey: "season-1",
	metadataId: "meta-1",
	imageId: null,
	seasonNumber: 1,
	name: "Season 1",
	overview: null,
	airDate: "2026-01-01",
	status: "released",
	createdAt: "2026-11-29T00:00:00.000Z",
	updatedAt: "2026-11-29T00:01:00.000Z",
};

const progress = {
	watchedCount: 3,
	totalCount: 10,
	percent: 30,
};

describe("season progress contract", () => {
	test("accepts the server's watched and total counts with a percent, and a null percent for an empty season", () => {
		expect(Value.Check(SeasonProgressSchema, progress)).toBe(true);
		expect(Value.Check(SeasonProgressSchema, { watchedCount: 0, totalCount: 0, percent: null })).toBe(true);
	});

	test("refuses a percent outside 0-100 and negative counts", () => {
		expect(Value.Check(SeasonProgressSchema, { ...progress, percent: 101 })).toBe(false);
		expect(Value.Check(SeasonProgressSchema, { ...progress, percent: -1 })).toBe(false);
		expect(Value.Check(SeasonProgressSchema, { ...progress, watchedCount: -1 })).toBe(false);
		expect(Value.Check(SeasonProgressSchema, { ...progress, totalCount: -1 })).toBe(false);
	});

	test("a season row accepts progress only as the include fragment, never as part of the core", () => {
		expect(Value.Check(SeasonListItemSchema, season)).toBe(true);
		expect(Value.Check(SeasonListItemSchema, { ...season, progress })).toBe(true);
		expect(Value.Check(SeasonListItemSchema, { ...season, progress: { ...progress, percent: 101 } })).toBe(false);
		expect(Value.Check(SeasonByIdResponseSchema, season)).toBe(true);
		expect(Value.Check(SeasonByIdResponseSchema, { ...season, progress })).toBe(true);
	});
});
