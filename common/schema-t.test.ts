import { describe, expect, test } from "bun:test";
import { TypeCompiler } from "@sinclair/typebox/compiler";
import { SubtitleDelayMsSchema } from "./media-chapters";
import { MaxAgeDaysSchema } from "./next-up";
import { t } from "./schema-t";

describe("t.IntegerString", () => {
	test("keeps the $id on the outer schema only", () => {
		const schema = t.IntegerString({ minimum: 0, maximum: 10, $id: "BoundedId" });
		expect(schema.$id).toBe("BoundedId");
		const nestedIds: unknown[] = [];
		const walk = (node: unknown): void => {
			if (!node || typeof node !== "object") return;
			for (const [key, value] of Object.entries(node)) {
				if (key === "$id") nestedIds.push(value);
				else walk(value);
			}
		};
		walk({ ...schema, $id: undefined });
		expect(nestedIds).toEqual([]);
	});

	test("t.Integer is the plain wire integer, not a transform", () => {
		expect(t.Integer({ minimum: 0 })).toMatchObject({ type: "integer", minimum: 0 });
	});

	test("compiles to a check that terminates and still enforces the bounds", () => {
		const compiled = TypeCompiler.Compile(SubtitleDelayMsSchema);
		expect(compiled.Check(100)).toBe(true);
		expect(compiled.Check(20_000)).toBe(false);
	});

	test("every named bounded integer compiles", () => {
		for (const schema of [SubtitleDelayMsSchema, MaxAgeDaysSchema]) {
			const compiled = TypeCompiler.Compile(schema);
			expect(compiled.Check(schema.minimum ?? 0)).toBe(true);
		}
	});
});
