import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { TrickplayRegenerateRequestSchema } from "./admin";
import { BulkTerminateSessionsSchema } from "./admin-live-activity";
import { BulkDeleteBodySchema } from "./bulk-delete";
import { BulkRefreshBodySchema } from "./bulk-refresh";
import { LibraryScanProgressResponseSchema } from "./library-scan";
import { WatchStateBulkIdsSchema } from "./playback-progress.types";
import { PluginValidationIssueSchema } from "./plugin-catalog";
import { PluginBulkStateBodySchema } from "./plugins";
import { TaskTriggerSchema } from "./scheduled-tasks";
import { type PlaybackDecisionContract, PlaybackDecisionSchema } from "./stream";
import type { PlaybackDecision } from "./stream.types";

/**
 * Contract checks for the request and response shapes of 1.3.0. The limits here are the ones
 * the server enforces and documents: a limit that moves on either side fails here first.
 */

const ids = (count: number, prefix = "id") => Array.from({ length: count }, (_, index) => `${prefix}-${index}`);

describe("trickplay regeneration request", () => {
	test("accepts a library, title or season scope with one id", () => {
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "library", id: "lib-1" })).toBe(true);
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "title", id: "title-1", force: true })).toBe(true);
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "season", id: "season-1" })).toBe(true);
	});

	test("accepts up to 50 titles in one titles request", () => {
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "titles", ids: ids(50) })).toBe(true);
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "titles", ids: ids(51) })).toBe(false);
	});

	test("refuses an empty title list and an over-long title id", () => {
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "titles", ids: [] })).toBe(false);
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "titles", ids: ["x".repeat(129)] })).toBe(false);
	});

	test("a titles request needs ids, and an unknown scope is refused", () => {
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "titles", id: "title-1" })).toBe(false);
		expect(Value.Check(TrickplayRegenerateRequestSchema, { scope: "all", id: "x" })).toBe(false);
	});
});

describe("task triggers", () => {
	test("accept a trigger without a server-assigned id", () => {
		expect(Value.Check(TaskTriggerSchema, { type: "daily", timeOfDay: "03:00" })).toBe(true);
		expect(Value.Check(TaskTriggerSchema, { id: "server-trigger", type: "interval", intervalMinutes: 15 })).toBe(true);
		expect(Value.Check(TaskTriggerSchema, { id: 1, type: "startup" })).toBe(false);
	});

	// TypeBox objects allow extra properties, so Value.Check alone cannot pin the
	// removal: assert the schema no longer declares the field and Clean drops it.
	test("do not declare the removed maxRuntimeMinutes field", () => {
		expect(Object.hasOwn(TaskTriggerSchema.properties, "maxRuntimeMinutes")).toBe(false);
		expect(Value.Clean(TaskTriggerSchema, { type: "daily", maxRuntimeMinutes: 5 })).toEqual({ type: "daily" });
	});
});

describe("bulk id lists", () => {
	test("bulk refresh takes 1 to 50 ids", () => {
		expect(Value.Check(BulkRefreshBodySchema, { ids: ids(1) })).toBe(true);
		expect(Value.Check(BulkRefreshBodySchema, { ids: ids(50) })).toBe(true);
		expect(Value.Check(BulkRefreshBodySchema, { ids: ids(51) })).toBe(false);
		expect(Value.Check(BulkRefreshBodySchema, { ids: [] })).toBe(false);
	});

	test("bulk refresh takes all:true instead of ids", () => {
		expect(Value.Check(BulkRefreshBodySchema, { all: true })).toBe(true);
		expect(Value.Check(BulkRefreshBodySchema, { all: false })).toBe(false);
		expect(Value.Check(BulkRefreshBodySchema, {})).toBe(false);
	});

	test("bulk delete takes 1 to 50 ids and the force flag", () => {
		expect(Value.Check(BulkDeleteBodySchema, { ids: ids(50), force: true })).toBe(true);
		expect(Value.Check(BulkDeleteBodySchema, { ids: ids(51) })).toBe(false);
	});

	test("live stream termination takes up to 100 sessions and a reason of up to 200 characters", () => {
		expect(Value.Check(BulkTerminateSessionsSchema, { ids: ids(100, "session"), reason: "maintenance" })).toBe(true);
		expect(Value.Check(BulkTerminateSessionsSchema, { ids: ids(101, "session") })).toBe(false);
		expect(Value.Check(BulkTerminateSessionsSchema, { ids: ["s-1"], reason: "x".repeat(200) })).toBe(true);
		expect(Value.Check(BulkTerminateSessionsSchema, { ids: ["s-1"], reason: "x".repeat(201) })).toBe(false);
	});

	test("plugin enable and disable takes up to 100 plugins", () => {
		expect(Value.Check(PluginBulkStateBodySchema, { ids: ids(100, "plugin"), patch: { enabled: true } })).toBe(true);
		expect(Value.Check(PluginBulkStateBodySchema, { ids: ids(101, "plugin"), patch: { enabled: true } })).toBe(false);
	});

	test("watch state changes take up to 500 files", () => {
		expect(Value.Check(WatchStateBulkIdsSchema, { ids: ids(500, "file") })).toBe(true);
		expect(Value.Check(WatchStateBulkIdsSchema, { ids: ids(501, "file") })).toBe(false);
	});
});

describe("library scan progress", () => {
	test("a queued scan has no percentage and a running scan has one between 0 and 100", () => {
		const response = {
			data: [
				{
					libraryId: "lib-1",
					status: "pending",
					progressPercent: null,
					phase: "queued",
					totalFiles: 0,
					analyzedFiles: 0,
					changedFiles: 0,
					skippedFiles: 0,
					failedFiles: 0,
				},
				{
					libraryId: "lib-2",
					status: "running",
					progressPercent: 42,
					phase: "enqueueing",
					totalFiles: 100,
					analyzedFiles: 0,
					changedFiles: 0,
					skippedFiles: 0,
					failedFiles: 0,
				},
			],
		};

		expect(Value.Check(LibraryScanProgressResponseSchema, response)).toBe(true);
		const running = (progressPercent: number) => ({
			data: [
				{
					libraryId: "lib-2",
					status: "running",
					progressPercent,
					phase: "enqueueing",
					totalFiles: 0,
					analyzedFiles: 0,
					changedFiles: 0,
					skippedFiles: 0,
					failedFiles: 0,
				},
			],
		});

		expect(Value.Check(LibraryScanProgressResponseSchema, running(101))).toBe(false);
		expect(Value.Check(LibraryScanProgressResponseSchema, running(-1))).toBe(false);
	});

	test("only pending and running are reported as active", () => {
		const done = { data: [{ libraryId: "lib-1", status: "done", progressPercent: null }] };

		expect(Value.Check(LibraryScanProgressResponseSchema, done)).toBe(false);
	});
});

describe("plugin validation issues", () => {
	test("params hold only primitive values the translation can interpolate", () => {
		const issue = {
			severity: "error",
			code: "plugin.catalog_entry_invalid",
			message: "entry 2 is invalid",
			params: { index: 2, field: "homepage", strict: true, unset: null },
		};

		expect(Value.Check(PluginValidationIssueSchema, issue)).toBe(true);
		expect(Value.Check(PluginValidationIssueSchema, { ...issue, params: { nested: { a: 1 } } })).toBe(false);
		expect(Value.Check(PluginValidationIssueSchema, { ...issue, params: { list: [1] } })).toBe(false);
	});

	test("params are optional, and severity is error or warning only", () => {
		expect(Value.Check(PluginValidationIssueSchema, { severity: "warning", code: "plugin.catalog_entry_invalid", message: "x" })).toBe(
			true,
		);
		expect(Value.Check(PluginValidationIssueSchema, { severity: "fatal", code: "plugin.catalog_entry_invalid", message: "x" })).toBe(false);
		// The code field is the ErrorCode wire schema: a newer server's uncatalogued code still validates.
		expect(Value.Check(PluginValidationIssueSchema, { severity: "warning", code: "plugin.x", message: "x" })).toBe(true);
	});
});

describe("playback decision", () => {
	const decision: PlaybackDecision = {
		mode: "transcode",
		videoTranscode: true,
		audioTranscode: false,
		videoStreamIndex: 0,
		audioStreamIndex: 1,
		reason: "codec",
	};

	test("the schema and the public type carry the selected video stream index", () => {
		const fromSchema: PlaybackDecisionContract = {
			mode: "transcode",
			videoTranscode: true,
			audioTranscode: false,
			videoStreamIndex: 0,
			reason: "codec",
		};
		const asInterface: PlaybackDecision = fromSchema;

		expect(Value.Check(PlaybackDecisionSchema, decision)).toBe(true);
		expect(Value.Check(PlaybackDecisionSchema, { ...decision, videoStreamIndex: 2 })).toBe(true);
		expect(asInterface.videoStreamIndex).toBe(0);
	});

	test("a negative, fractional or non-numeric video stream index is refused", () => {
		expect(Value.Check(PlaybackDecisionSchema, { ...decision, videoStreamIndex: -1 })).toBe(false);
		expect(Value.Check(PlaybackDecisionSchema, { ...decision, videoStreamIndex: 1.5 })).toBe(false);
		expect(Value.Check(PlaybackDecisionSchema, { ...decision, videoStreamIndex: "0" })).toBe(false);
	});

	test("all pre-existing decision fields keep their shape", () => {
		const full: PlaybackDecision = {
			mode: "direct-stream",
			videoTranscode: false,
			audioTranscode: false,
			videoCodec: "h264",
			videoBitrateKbps: 4000,
			forceSoftware: false,
			tonemap: true,
			hdrPassthrough: false,
			tonemapTransfer: "smpte2084",
			audioStreamIndex: 3,
			audioChannels: 6,
			reason: "remux",
			reasons: { video: { code: "video.remux" }, audio: { code: "audio.copy" } },
			formatName: "matroska",
			durationSeconds: 3600,
			sourceFps: 23.976,
		};

		expect(Value.Check(PlaybackDecisionSchema, full)).toBe(true);
		expect(Value.Check(PlaybackDecisionSchema, { ...full, mode: "unknown" })).toBe(false);
		expect(Value.Check(PlaybackDecisionSchema, { ...full, reasons: { video: { code: "x" } } })).toBe(false);
	});
});
