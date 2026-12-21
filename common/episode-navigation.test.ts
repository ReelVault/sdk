import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	EpisodeNeighborsResponseSchema,
	EpisodeSummarySchema,
	SeriesProgressResponseSchema,
	SessionQueueResponseSchema,
	UpNextQuerySchema,
	UpNextReasonSchema,
	UpNextResponseSchema,
} from "./episode-navigation";

const episode = {
	episodeId: "ep-2",
	mediaFileId: "file-2",
	title: "Second",
	seasonNumber: 1,
	episodeNumber: 2,
	available: true,
	resumePositionSeconds: 120.5,
};

describe("episode navigation contracts", () => {
	test("accepts the server's episode summary and its nullable fields", () => {
		expect(Value.Check(EpisodeSummarySchema, episode)).toBe(true);
		expect(Value.Check(EpisodeSummarySchema, { ...episode, mediaFileId: null, title: null, resumePositionSeconds: null })).toBe(true);
		expect(Value.Check(EpisodeSummarySchema, { ...episode, resumePositionSeconds: -1 })).toBe(false);
	});

	test("up next carries a bounded reason on every entry", () => {
		expect(Value.Check(UpNextReasonSchema, "resume")).toBe(true);
		expect(Value.Check(UpNextReasonSchema, "next_episode")).toBe(true);
		expect(Value.Check(UpNextResponseSchema, { data: [{ ...episode, reason: "unwatched" }] })).toBe(true);
		expect(Value.Check(UpNextResponseSchema, { data: [{ ...episode, reason: "random" }] })).toBe(false);
	});

	test("up next refuses a limit outside three through five and fractions", () => {
		expect(Value.Check(UpNextQuerySchema, { limit: 3 })).toBe(true);
		expect(Value.Check(UpNextQuerySchema, { limit: 5 })).toBe(true);
		expect(Value.Check(UpNextQuerySchema, { limit: 1 })).toBe(false);
		expect(Value.Check(UpNextQuerySchema, { limit: 99 })).toBe(false);
		// The field stays optional in the client contract; the route applies the default.
		expect(Value.Check(UpNextQuerySchema, {})).toBe(true);
		expect(Value.Check(UpNextQuerySchema, { limit: 1.5 })).toBe(false);
	});

	test("session creation carries the queue alongside the session", () => {
		const session = {
			operationId: "op-1",
			mode: "transcode",
			sessionId: "sess-1",
			reasons: { video: { code: "stream.transcode" }, audio: { code: "stream.direct" } },
			audioStreamIndex: null,
			subtitleLanguage: null,
			subtitlesEnabled: false,
			forcedSubtitlesOnly: false,
			subtitleId: null,
			subtitleStreamIndex: null,
			subtitleType: null,
			queue: { position: 2, total: 12 },
		};
		expect(Value.Check(SessionQueueResponseSchema, session)).toBe(true);
		expect(Value.Check(SessionQueueResponseSchema, { ...session, queue: { position: 0, total: 12 } })).toBe(false);
		expect(Value.Check(SessionQueueResponseSchema, { ...session, queue: undefined })).toBe(false);
	});

	test("neighbors and series progress use the same episode shape", () => {
		expect(Value.Check(EpisodeNeighborsResponseSchema, { metadataId: "meta-1", episodeId: "ep-2", previous: episode, next: null })).toBe(
			true,
		);
		expect(
			Value.Check(SeriesProgressResponseSchema, {
				metadataId: "meta-1",
				watched: 2,
				total: 12,
				percent: 17,
				nextEpisode: episode,
				lastWatchedEpisode: null,
			}),
		).toBe(true);
		expect(
			Value.Check(SeriesProgressResponseSchema, {
				metadataId: "meta-1",
				watched: 2,
				total: 12,
				percent: 101,
				nextEpisode: null,
				lastWatchedEpisode: null,
			}),
		).toBe(false);
	});
});
