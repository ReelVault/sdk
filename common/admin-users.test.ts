import { describe, expect, expectTypeOf, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { type AdminUpdateUser, AdminUpdateUserSchema } from "./admin-users";

describe("admin update user contract", () => {
	test("accepts wire integers and null for the session policy fields", () => {
		expect(Value.Check(AdminUpdateUserSchema, {})).toBe(true);
		expect(Value.Check(AdminUpdateUserSchema, { sessionLifetimeSeconds: 60, sessionIdleSeconds: 60 })).toBe(true);
		expect(Value.Check(AdminUpdateUserSchema, { sessionLifetimeSeconds: 3600, sessionIdleSeconds: null })).toBe(true);
		expect(Value.Check(AdminUpdateUserSchema, { sessionLifetimeSeconds: null, sessionIdleSeconds: null })).toBe(true);
	});

	test("rejects strings and values below the minimum for the session policy fields", () => {
		for (const field of ["sessionLifetimeSeconds", "sessionIdleSeconds"] as const) {
			expect(Value.Check(AdminUpdateUserSchema, { [field]: "3600" })).toBe(false);
			expect(Value.Check(AdminUpdateUserSchema, { [field]: 59 })).toBe(false);
			expect(Value.Check(AdminUpdateUserSchema, { [field]: 60.5 })).toBe(false);
			expect(Value.Check(AdminUpdateUserSchema, { [field]: true })).toBe(false);
		}
	});

	test("types the session policy fields as optional nullable numbers", () => {
		expectTypeOf<AdminUpdateUser["sessionLifetimeSeconds"]>().toEqualTypeOf<number | null | undefined>();
		expectTypeOf<AdminUpdateUser["sessionIdleSeconds"]>().toEqualTypeOf<number | null | undefined>();
	});
});
