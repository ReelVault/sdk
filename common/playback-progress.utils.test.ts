import { describe, expect, test } from "bun:test";

import { progressDurationFits, selectCompatibleProgress } from "./playback-progress.utils";

describe("progressDurationFits", () => {
	test("fits when saved and opened durations are within 2 seconds", () => {
		expect(progressDurationFits(1200, 1200)).toBe(true);
		expect(progressDurationFits(1202, 1200)).toBe(true);
		expect(progressDurationFits(1198, 1200)).toBe(true);
		expect(progressDurationFits(1200, 1202)).toBe(true);
		expect(progressDurationFits(1200, 1198)).toBe(true);
	});

	test("refuses durations more than 2 seconds apart", () => {
		expect(progressDurationFits(1202.01, 1200)).toBe(false);
		expect(progressDurationFits(1197.99, 1200)).toBe(false);
		expect(progressDurationFits(1203, 1200)).toBe(false);
		expect(progressDurationFits(1800, 1200)).toBe(false);
		expect(progressDurationFits(1200, 1800)).toBe(false);
	});

	test("unknown durations cannot rule a record out", () => {
		expect(progressDurationFits(null, 1200)).toBe(true);
		expect(progressDurationFits(undefined, 1200)).toBe(true);
		expect(progressDurationFits(0, 1200)).toBe(true);
		expect(progressDurationFits(-5, 1200)).toBe(true);
		expect(progressDurationFits(1200, null)).toBe(true);
		expect(progressDurationFits(1200, undefined)).toBe(true);
		expect(progressDurationFits(1200, 0)).toBe(true);
		expect(progressDurationFits(1200, -5)).toBe(true);
		expect(progressDurationFits(null, null)).toBe(true);
		expect(progressDurationFits(0, 0)).toBe(true);
	});
});

describe("selectCompatibleProgress", () => {
	const incompatible = { id: "other-cut", duration: 1800 };
	const fitting = { id: "same-cut", duration: 1202 };
	const alsoFitting = { id: "exact-cut", duration: 1200 };

	test("returns the first candidate whose duration fits the opened file", () => {
		expect(selectCompatibleProgress([fitting, alsoFitting], 1200)).toBe(fitting);
	});

	test("skips incompatible candidates and falls back to a later fitting one", () => {
		expect(selectCompatibleProgress([incompatible, fitting], 1200)).toBe(fitting);
	});

	test("skips null and undefined candidates", () => {
		expect(selectCompatibleProgress([null, undefined, fitting], 1200)).toBe(fitting);
	});

	test("returns null when no candidate fits", () => {
		expect(selectCompatibleProgress([incompatible], 1200)).toBeNull();
		expect(selectCompatibleProgress([], 1200)).toBeNull();
		expect(selectCompatibleProgress([null, undefined], 1200)).toBeNull();
	});

	test("a candidate with an unknown duration fits any opened duration", () => {
		const unknownDuration: { id: string; duration?: number | null | undefined } = { id: "no-duration" };
		const nullDuration: { id: string; duration: number | null } = { id: "null-duration", duration: null };

		expect(selectCompatibleProgress([incompatible, unknownDuration], 1200)).toBe(unknownDuration);
		expect(selectCompatibleProgress([nullDuration], 1200)).toBe(nullDuration);
	});

	test("an unknown opened duration fits the first candidate", () => {
		expect(selectCompatibleProgress([incompatible, fitting], null)).toBe(incompatible);
		expect(selectCompatibleProgress([incompatible, fitting], undefined)).toBe(incompatible);
		expect(selectCompatibleProgress([incompatible, fitting], 0)).toBe(incompatible);
	});
});
