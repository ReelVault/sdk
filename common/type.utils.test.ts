import { describe, expect, test } from "bun:test";

import { isRecord } from "./type.utils";

describe("isRecord", () => {
	test("accepts plain objects, including empty and null-prototype records", () => {
		expect(isRecord({})).toBe(true);
		expect(isRecord({ id: "m-1", count: 2 })).toBe(true);
		expect(isRecord(Object.create(null) as Record<string, unknown>)).toBe(true);
		expect(isRecord(new Date())).toBe(true);
	});

	test("refuses null, arrays, primitives and functions", () => {
		expect(isRecord(null)).toBe(false);
		expect(isRecord(undefined)).toBe(false);
		expect(isRecord([])).toBe(false);
		expect(isRecord(["a"])).toBe(false);
		expect(isRecord("record")).toBe(false);
		expect(isRecord(42)).toBe(false);
		expect(isRecord(true)).toBe(false);
		expect(isRecord(() => null)).toBe(false);
		expect(isRecord(Symbol("record"))).toBe(false);
	});

	test("narrows the value to a string-keyed record", () => {
		const value: unknown = { id: "m-1" };

		if (!isRecord(value)) throw new Error("expected a record");

		expect(value.id).toBe("m-1");
	});
});
