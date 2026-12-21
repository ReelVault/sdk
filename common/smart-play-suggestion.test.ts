import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { type SmartPlaySuggestion, SmartPlaySuggestionSchema } from "./stream";

/**
 * The smart-play contract is shared by the single suggestion endpoint and the
 * batched grid endpoint. Series suggestions carry display metadata; movie
 * suggestions carry none.
 */

// Type-level assignment: it compiles only if the public type accepts the
// display metadata.
const seriesSuggestion: SmartPlaySuggestion = {
	type: "next_episode",
	mediaFileId: "file-2",
	audioStreamIndex: 1,
	subtitleId: "sub-eng",
	// Server-decided resume point for the suggested file, in seconds (RQ-021).
	resumePositionSeconds: null,
	seasonNumber: 2,
	episodeNumber: 5,
	episodeTitle: "The Long Night",
	seriesTitle: "Example Show",
	year: 2026,
};

const movieSuggestion: SmartPlaySuggestion = {
	type: "continue",
	mediaFileId: "file-1",
};

describe("smart play suggestion", () => {
	test("a series suggestion carries its display metadata", () => {
		expect(Value.Check(SmartPlaySuggestionSchema, seriesSuggestion)).toBe(true);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "next_episode", mediaFileId: "file-2", year: 2026 })).toBe(true);
	});

	test("a movie suggestion needs no display metadata", () => {
		expect(Value.Check(SmartPlaySuggestionSchema, movieSuggestion)).toBe(true);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "new", mediaFileId: "file-3" })).toBe(true);
	});

	test("the pre-existing fields keep their shape", () => {
		expect(
			Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", audioStreamIndex: null, subtitleId: null }),
		).toBe(true);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "unknown", mediaFileId: "file-1" })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue" })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", audioStreamIndex: 1.5 })).toBe(false);
	});

	test("a suggestion carries the server-decided resume position in seconds", () => {
		// null = start from the beginning; absent (movieSuggestion above) stays accepted.
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", resumePositionSeconds: 754.5 })).toBe(true);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", resumePositionSeconds: 0 })).toBe(true);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", resumePositionSeconds: null })).toBe(true);
	});

	test("the resume position cannot be negative or non-numeric", () => {
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", resumePositionSeconds: -1 })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { type: "continue", mediaFileId: "file-1", resumePositionSeconds: "754.5" })).toBe(false);
	});

	test("display metadata is typed and cannot replace the playback fields", () => {
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, seasonNumber: "2" })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, episodeNumber: null })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, episodeTitle: 5 })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, seriesTitle: true })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, year: "2026" })).toBe(false);
	});
});
