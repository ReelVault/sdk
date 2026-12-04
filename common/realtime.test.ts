import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type MaintenanceAction, MaintenanceActionSchema } from "./admin-maintenance";
import { REALTIME_SCHEMA_VERSION, type RealtimeEnvelope, type RealtimeEventMap } from "./realtime";

/**
 * A socket that negotiated `?compact=1` omits the legacy aliases; an older
 * socket still sends them. Both wire forms must satisfy the one public type.
 */

// Compile-time assignments: these fail `check-types` if the aliases become
// required again, which would break compact frames at the type boundary.
const compactFrame: RealtimeEnvelope<{ jobId: string }> = {
	version: REALTIME_SCHEMA_VERSION,
	type: "worker:job:completed",
	seq: 7,
	timestamp: "2026-11-30T09:00:00.000Z",
	data: { jobId: "job-7" },
};

const legacyFrame: RealtimeEnvelope<{ jobId: string }> = {
	version: REALTIME_SCHEMA_VERSION,
	type: "worker:job:completed",
	seq: 7,
	timestamp: "2026-11-30T09:00:00.000Z",
	data: { jobId: "job-7" },
	payload: { jobId: "job-7" },
	occurredAt: "2026-11-30T09:00:00.000Z",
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
			};

			expect(Value.Check(MaintenanceActionSchema, frame.action)).toBe(true);
		}
	});
});

describe("realtime envelope", () => {
	test("a compact frame leaves both legacy aliases undefined", () => {
		expect(compactFrame.payload).toBeUndefined();
		expect(compactFrame.occurredAt).toBeUndefined();
		expect(compactFrame.data).toEqual({ jobId: "job-7" });
	});

	test("a legacy frame still carries both aliases alongside data and timestamp", () => {
		expect(legacyFrame.payload).toEqual({ jobId: "job-7" });
		expect(legacyFrame.occurredAt).toBe("2026-11-30T09:00:00.000Z");
		expect(legacyFrame.timestamp).toBe("2026-11-30T09:00:00.000Z");
	});
});
