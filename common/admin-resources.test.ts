import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { AdminResourceAlertSchema } from "./admin-resources";

describe("admin resource alert schema", () => {
	test("carries only the fields the server emits", () => {
		expect(Object.keys(AdminResourceAlertSchema.properties).toSorted()).toEqual(["code", "params", "severity", "timestamp", "type"]);
		for (const field of ["metric", "threshold", "workerId"]) {
			expect(Object.hasOwn(AdminResourceAlertSchema.properties, field), field).toBe(false);
		}
	});

	test("accepts an alert with its code and params and refuses an unknown severity", () => {
		const alert = {
			type: "memory",
			code: "system.memory_high",
			params: { percent: 85 },
			severity: "warning",
			timestamp: 1_767_225_600_000,
		};

		expect(Value.Check(AdminResourceAlertSchema, alert)).toBe(true);
		expect(Value.Check(AdminResourceAlertSchema, { ...alert, severity: "info" })).toBe(false);
	});
});
