import { describe, expect, expectTypeOf, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	TWO_FACTOR_CODE_MAX_LENGTH,
	TWO_FACTOR_METHODS,
	TwoFactorConfirmRequestSchema,
	type TwoFactorMethod,
	TwoFactorMethodSchema,
	TwoFactorVerifyRequestSchema,
} from "./two-factor";

describe("two-factor methods", () => {
	test("the runtime list, the schema literals and the type are one vocabulary", () => {
		expect([...TWO_FACTOR_METHODS]).toEqual(["totp", "backupCode"]);
		expect(TwoFactorMethodSchema.anyOf.map((entry) => entry.const)).toEqual([...TWO_FACTOR_METHODS]);
		expectTypeOf<TwoFactorMethod>().toEqualTypeOf<(typeof TWO_FACTOR_METHODS)[number]>();
		for (const method of TWO_FACTOR_METHODS) {
			expect(Value.Check(TwoFactorMethodSchema, method)).toBe(true);
		}
		expect(Value.Check(TwoFactorMethodSchema, "sms")).toBe(false);
		expect(Value.Check(TwoFactorMethodSchema, "")).toBe(false);
	});

	test("the verify request accepts each method and rejects an unknown one", () => {
		for (const method of TWO_FACTOR_METHODS) {
			expect(Value.Check(TwoFactorVerifyRequestSchema, { method, code: "123456" })).toBe(true);
		}
		expect(Value.Check(TwoFactorVerifyRequestSchema, { method: "sms", code: "123456" })).toBe(false);
	});

	test("both request schemas cap the code at 64 characters", () => {
		expect(TWO_FACTOR_CODE_MAX_LENGTH).toBe(64);

		const atCap = "1".repeat(TWO_FACTOR_CODE_MAX_LENGTH);
		expect(Value.Check(TwoFactorVerifyRequestSchema, { method: "totp", code: atCap })).toBe(true);
		expect(Value.Check(TwoFactorVerifyRequestSchema, { method: "totp", code: "1".repeat(65) })).toBe(false);
		expect(Value.Check(TwoFactorConfirmRequestSchema, { code: atCap })).toBe(true);
		expect(Value.Check(TwoFactorConfirmRequestSchema, { code: "1".repeat(65) })).toBe(false);
		expect(Value.Check(TwoFactorConfirmRequestSchema, { code: "12345" })).toBe(false);
	});
});
