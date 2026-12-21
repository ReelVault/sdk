import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { ProfileInsightsSchema } from "./activity";

const insights = {
	range: "all",
	totalMinutes: 120,
	previousPeriodMinutes: null,
	dailyAverageMinutes: 1,
	titlesWatched: 2,
	completedTitlesCount: 1,
	longestSessionMinutes: 90,
	topGenre: null,
	topActor: null,
	topMovies: [],
	topShows: [],
	genresDistribution: [],
	hourlyHeatmap: [],
	dailyActivity: [],
};

describe("profile insights previous period", () => {
	test("all-time insights carry a null previous period", () => {
		expect(Value.Check(ProfileInsightsSchema, insights)).toBe(true);
		const { previousPeriodMinutes: _omitted, ...withoutPrevious } = insights;
		expect(Value.Check(ProfileInsightsSchema, withoutPrevious)).toBe(false);
	});

	test("a timed range keeps a non-negative previous period", () => {
		expect(Value.Check(ProfileInsightsSchema, { ...insights, range: "30d", previousPeriodMinutes: 0 })).toBe(true);
		expect(Value.Check(ProfileInsightsSchema, { ...insights, range: "30d", previousPeriodMinutes: 60 })).toBe(true);
		expect(Value.Check(ProfileInsightsSchema, { ...insights, range: "30d", previousPeriodMinutes: -1 })).toBe(false);
	});
});
