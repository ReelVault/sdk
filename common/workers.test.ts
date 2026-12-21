import { describe, expect, expectTypeOf, test } from "bun:test";

import type { TLiteral } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import { WORKER_JOB_STATES as WORKER_JOB_STATES_BARREL } from "./index";
import {
	WORKER_JOB_STATES,
	type WorkerJobState,
	WorkerJobStateSchema,
	type WorkerOperationStatus,
	WorkerOperationStatusSchema,
	type WorkerStatusFilter,
	WorkerStatusFilterSchema,
} from "./workers";

describe("worker job states", () => {
	test("the runtime array holds exactly the lifecycle in order, without duplicates, and rides the common barrel", () => {
		expect([...WORKER_JOB_STATES]).toEqual(["pending", "running", "completed", "failed", "cancelled"]);
		expect(new Set(WORKER_JOB_STATES).size).toBe(WORKER_JOB_STATES.length);
		expect(WORKER_JOB_STATES_BARREL).toBe(WORKER_JOB_STATES);
	});

	test("the job and operation schemas carry exactly the array's literals in order, and the status filter appends active", () => {
		const literalValues = (schema: { anyOf: Array<{ const: string }> }): string[] => schema.anyOf.map((entry) => entry.const);

		expect(literalValues(WorkerJobStateSchema)).toEqual([...WORKER_JOB_STATES]);
		expect(literalValues(WorkerOperationStatusSchema)).toEqual([...WORKER_JOB_STATES]);
		expect(literalValues(WorkerStatusFilterSchema)).toEqual([...WORKER_JOB_STATES, "active"]);
		expect(WorkerJobStateSchema.$id).toBe("WorkerJobState");
		expect(WorkerOperationStatusSchema.$id).toBe("WorkerOperationStatus");
		expect(WorkerStatusFilterSchema.$id).toBe("WorkerStatusFilter");
	});

	test("the exported types are the array's element union and each schema's static type", () => {
		const states: readonly WorkerJobState[] = WORKER_JOB_STATES;

		expect(states).toEqual([...WORKER_JOB_STATES]);
		expectTypeOf<typeof WorkerJobStateSchema.static>().toEqualTypeOf<WorkerJobState>();
		expectTypeOf<typeof WorkerOperationStatusSchema.static>().toEqualTypeOf<WorkerOperationStatus>();
		expectTypeOf<typeof WorkerStatusFilterSchema.static>().toEqualTypeOf<WorkerStatusFilter>();
		// Tuple unions, not array-mapped unions: `TUnion<TLiteral<...>[]>` collapses to `never` for
		// consumers of the emitted declarations (see media-markers.ts).
		type WorkerStateLiterals = [TLiteral<"pending">, TLiteral<"running">, TLiteral<"completed">, TLiteral<"failed">, TLiteral<"cancelled">];
		expectTypeOf<(typeof WorkerJobStateSchema)["anyOf"]>().toEqualTypeOf<WorkerStateLiterals>();
		expectTypeOf<(typeof WorkerOperationStatusSchema)["anyOf"]>().toEqualTypeOf<WorkerStateLiterals>();
		expectTypeOf<(typeof WorkerStatusFilterSchema)["anyOf"]>().toEqualTypeOf<[...WorkerStateLiterals, TLiteral<"active">]>();
	});

	test("the schemas accept only their own values", () => {
		for (const state of WORKER_JOB_STATES) {
			expect(Value.Check(WorkerJobStateSchema, state)).toBe(true);
			expect(Value.Check(WorkerOperationStatusSchema, state)).toBe(true);
			expect(Value.Check(WorkerStatusFilterSchema, state)).toBe(true);
		}
		expect(Value.Check(WorkerStatusFilterSchema, "active")).toBe(true);
		expect(Value.Check(WorkerJobStateSchema, "active")).toBe(false);
		expect(Value.Check(WorkerOperationStatusSchema, "active")).toBe(false);
		expect(Value.Check(WorkerJobStateSchema, "processing")).toBe(false);
		expect(Value.Check(WorkerStatusFilterSchema, "processing")).toBe(false);
		expect(Value.Check(WorkerJobStateSchema, "")).toBe(false);
	});
});
