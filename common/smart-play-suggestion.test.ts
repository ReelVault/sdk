import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import type { PlaybackViewResponse } from "./composite-views";
import { type SmartPlaySuggestion, SmartPlaySuggestionSchema } from "./stream";

/**
 * The smart-play contract is shared by the single suggestion endpoint, the
 * batched grid endpoint and the playback composite view. Series suggestions
 * carry display metadata; movie suggestions carry none.
 */

// Type-level assignment: it compiles only if the public type accepts the
// display metadata and the playback view keeps forwarding the same shape.
const seriesSuggestion: SmartPlaySuggestion = {
	type: "next_episode",
	mediaFileId: "file-2",
	audioStreamIndex: 1,
	subtitleId: "sub-eng",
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

const nextEpisode: NonNullable<PlaybackViewResponse["nextEpisode"]> = seriesSuggestion;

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

	test("display metadata is typed and cannot replace the playback fields", () => {
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, seasonNumber: "2" })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, episodeNumber: null })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, episodeTitle: 5 })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, seriesTitle: true })).toBe(false);
		expect(Value.Check(SmartPlaySuggestionSchema, { ...seriesSuggestion, year: "2026" })).toBe(false);
	});

	test("the typed composite-view assignment stays assignable to the schema", () => {
		expect(Value.Check(SmartPlaySuggestionSchema, nextEpisode)).toBe(true);
	});
});
