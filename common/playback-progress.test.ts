import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { WATCHED_HISTORY_MAX_BULK_IDS as WATCHED_HISTORY_MAX_BULK_IDS_BARREL } from "./index";
import {
	type MetadataPlaybackProgressItem,
	MetadataPlaybackProgressItemSchema,
	type PlaybackItemStatus,
	PlaybackItemStatusSchema,
	type PlaybackProgressItem,
	WATCHED_HISTORY_MAX_BULK_IDS,
	WatchStateBulkIdsSchema,
} from "./playback-progress.types";

const timestamp = "2026-01-01T00:00:00.000Z";

const progress: PlaybackProgressItem = {
	mediaFileId: "file-1",
	position: 754.5,
	duration: 3600,
	completed: false,
	updatedAt: timestamp,
};

// Type-level assignments: these compile only if the public types accept the
// server-decided resume position (RQ-021).
const inProgress: PlaybackItemStatus = {
	status: "in_progress",
	progress,
	resumePositionSeconds: 754.5,
};

const unwatched: PlaybackItemStatus = {
	status: "unwatched",
	progress: null,
	resumePositionSeconds: null,
};

describe("watched-history bulk ids cap", () => {
	test("the named cap is the schema's maxItems and is re-exported from the common barrel", () => {
		expect(WATCHED_HISTORY_MAX_BULK_IDS).toBe(500);
		expect(WatchStateBulkIdsSchema.properties.ids.maxItems).toBe(WATCHED_HISTORY_MAX_BULK_IDS);
		expect(WATCHED_HISTORY_MAX_BULK_IDS_BARREL).toBe(WATCHED_HISTORY_MAX_BULK_IDS);
	});

	test("accepts a full-cap request and refuses one id over, an empty list and a blank id", () => {
		const atCap = Array.from({ length: WATCHED_HISTORY_MAX_BULK_IDS }, (_, index) => `file-${index}`);
		expect(Value.Check(WatchStateBulkIdsSchema, { ids: atCap })).toBe(true);
		expect(Value.Check(WatchStateBulkIdsSchema, { ids: [...atCap, "file-over"] })).toBe(false);
		expect(Value.Check(WatchStateBulkIdsSchema, { ids: [] })).toBe(false);
		expect(Value.Check(WatchStateBulkIdsSchema, { ids: [""] })).toBe(false);
	});
});

describe("playback item status resume position", () => {
	test("carries the server-decided resume position in seconds", () => {
		expect(Value.Check(PlaybackItemStatusSchema, inProgress)).toBe(true);
		expect(Value.Check(PlaybackItemStatusSchema, { ...inProgress, resumePositionSeconds: 0 })).toBe(true);
	});

	test("null means there is nothing to resume, and absent stays accepted for additive rollout", () => {
		expect(Value.Check(PlaybackItemStatusSchema, unwatched)).toBe(true);
		expect(Value.Check(PlaybackItemStatusSchema, { status: "in_progress", progress })).toBe(true);
	});

	test("refuses negative or non-numeric resume positions", () => {
		expect(Value.Check(PlaybackItemStatusSchema, { ...inProgress, resumePositionSeconds: -1 })).toBe(false);
		expect(Value.Check(PlaybackItemStatusSchema, { ...inProgress, resumePositionSeconds: "754.5" })).toBe(false);
	});

	test("the resume position rides the per-episode and per-file records of the aggregate", () => {
		const aggregate: MetadataPlaybackProgressItem = {
			status: "in_progress",
			progress,
			resumePositionSeconds: 754.5,
			completedEpisodes: 1,
			totalEpisodes: 12,
			episodes: { "ep-2": inProgress },
			fileProgress: { "file-1": inProgress },
		};
		expect(Value.Check(MetadataPlaybackProgressItemSchema, aggregate)).toBe(true);
		expect(
			Value.Check(MetadataPlaybackProgressItemSchema, {
				...aggregate,
				episodes: { "ep-2": { ...inProgress, resumePositionSeconds: -5 } },
			}),
		).toBe(false);
	});
});
