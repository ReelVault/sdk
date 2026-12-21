import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { type MaintenanceAction, MaintenanceActionSchema, MaintenanceStatusSchema } from "./admin-maintenance";
import {
	REALTIME_SCHEMA_VERSION,
	type RealtimeEnvelope,
	type RealtimeEventMap,
	type RealtimeEventName,
	type RealtimePayload,
} from "./realtime";

/**
 * Sockets opened through the SDK always negotiate `?compact=1`; the envelope
 * carries only `data` and `timestamp`, with no legacy aliases.
 */

// Compile-time assignment: this fails `check-types` if a legacy alias field
// becomes required again, which would break compact frames at the type boundary.
const frame: RealtimeEnvelope<{ jobId: string }> = {
	version: REALTIME_SCHEMA_VERSION,
	type: "worker:job:completed",
	seq: 7,
	timestamp: "2026-11-30T09:00:00.000Z",
	data: { jobId: "job-7" },
};

type Identity<T> = <U>() => U extends T ? 1 : 2;
type Equals<A, B> = Identity<A> extends Identity<B> ? true : false;

// Compile-time: fails `check-types` if the realtime action set drifts from the shared maintenance union.
const _maintenanceActionsAreShared: Equals<RealtimeEventMap["maintenance:progress"]["action"], MaintenanceAction> = true;

// Compile-time: a maintenance frame may carry the combined server and web install action.
const combinedInstallFrame: RealtimeEventMap["maintenance:progress"] = {
	operationId: "op-1",
	action: "update-install-all",
	stage: "queued",
	at: "2026-12-04T10:00:00.000Z",
	completed: false,
	failed: false,
};

// Compile-time: the terminal frame carries its outcome flags and the install target.
const terminalInstallFrame: RealtimeEventMap["maintenance:progress"] = {
	operationId: "op-1",
	action: "update-install-all",
	stage: "completed",
	target: "server",
	at: "2026-12-04T10:05:00.000Z",
	completed: true,
	failed: false,
};

// Compile-time: listing every action here fails `check-types` when the shared maintenance union gains or loses one.
const maintenanceActionFlags: Record<MaintenanceAction, true> = {
	"settings-import": true,
	"settings-reset": true,
	"database-restore": true,
	"update-install": true,
	"update-rollback": true,
	"update-install-all": true,
};

describe("maintenance progress frames", () => {
	test("the combined install is an accepted action and an unknown action is refused", () => {
		expect(Value.Check(MaintenanceActionSchema, "update-install-all")).toBe(true);
		expect(Value.Check(MaintenanceActionSchema, combinedInstallFrame.action)).toBe(true);
		expect(Value.Check(MaintenanceActionSchema, "update-everything")).toBe(false);
	});

	test("every maintenance action is accepted as the action of a maintenance progress frame", () => {
		for (const action of Object.keys(maintenanceActionFlags) as MaintenanceAction[]) {
			const frame: RealtimeEventMap["maintenance:progress"] = {
				operationId: "op-1",
				action,
				stage: "queued",
				at: "2026-12-04T10:00:00.000Z",
				completed: false,
				failed: false,
			};

			expect(Value.Check(MaintenanceActionSchema, frame.action)).toBe(true);
		}
	});

	test("a terminal frame and its target satisfy the shared status schema", () => {
		expect(Value.Check(MaintenanceStatusSchema, terminalInstallFrame)).toBe(true);
		expect(Value.Check(MaintenanceStatusSchema, combinedInstallFrame)).toBe(true);
		expect(Value.Check(MaintenanceStatusSchema, { ...terminalInstallFrame, target: "desktop" })).toBe(false);
	});
});

// Compile-time: the admin markers page subscribes to this exact name, so it must be part of the static vocabulary.
const _markersChangedIsDeclared: Equals<"media-markers:changed" extends RealtimeEventName ? true : false, true> = true;
const _markersChangedActionSet: Equals<
	RealtimePayload<"media-markers:changed">["action"],
	"import" | "set" | "delete" | "plugin" | "automatic"
> = true;

const _markersChangedActionIsRequired: Equals<
	undefined extends RealtimePayload<"media-markers:changed">["action"] ? true : false,
	false
> = true;
const _markersChangedFileIdIsOptional: Equals<
	Pick<RealtimePayload<"media-markers:changed">, "mediaFileId">,
	{ mediaFileId?: string | undefined }
> = true;

// Compile-time: the file id scopes a change and may be omitted for an inventory-wide change.
const _markersChangedFileFrame: RealtimePayload<"media-markers:changed"> = {
	mediaFileId: "mf-1",
	action: "import",
};
const _markersChangedGlobalFrame: RealtimePayload<"media-markers:changed"> = {
	action: "import",
};

describe("realtime envelope", () => {
	test("a compact frame carries data and timestamp", () => {
		expect(frame.data).toEqual({ jobId: "job-7" });
		expect(frame.timestamp).toBe("2026-11-30T09:00:00.000Z");
		expect(frame.seq).toBe(7);
	});
});
