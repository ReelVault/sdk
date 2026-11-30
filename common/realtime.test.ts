import { describe, expect, test } from "bun:test";
import { REALTIME_SCHEMA_VERSION, type RealtimeEnvelope } from "./realtime";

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
