import { describe, expect, expectTypeOf, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { AdminUserSchema } from "./admin-users";
import { ACCOUNT_ROLES, type AccountRole, AccountRoleSchema, type AuthUser, AuthUserSchema } from "./auth-user";
import { type User, UserSchema } from "./user.types";

const authUser = {
	id: "user-1",
	name: "Ada",
	email: "ada@example.test",
	emailVerified: true,
	image: null,
	role: "user",
	twoFactorEnabled: false,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

const user = {
	...authUser,
	banned: false,
	banReason: null,
	banExpires: null,
	sessionLifetimeSeconds: null,
	sessionIdleSeconds: null,
};

describe("account role contract", () => {
	test("the shared union carries exactly the two account roles", () => {
		expect([...ACCOUNT_ROLES]).toEqual(["admin", "user"]);
		for (const role of ACCOUNT_ROLES) expect(Value.Check(AccountRoleSchema, role)).toBe(true);
		expect(Value.Check(AccountRoleSchema, "guest")).toBe(false);
		expectTypeOf<AccountRole>().toEqualTypeOf<"admin" | "user">();
		expectTypeOf<AuthUser["role"]>().toEqualTypeOf<AccountRole>();
		expectTypeOf<User["role"]>().toEqualTypeOf<AccountRole>();
	});

	test("auth and user schemas accept only admin or user, not arbitrary strings", () => {
		expect(Value.Check(AuthUserSchema, { ...authUser, role: "admin" })).toBe(true);
		expect(Value.Check(AuthUserSchema, authUser)).toBe(true);
		expect(Value.Check(AuthUserSchema, { ...authUser, role: "guest" })).toBe(false);
		expect(Value.Check(AuthUserSchema, { ...authUser, role: "" })).toBe(false);

		expect(Value.Check(UserSchema, { ...user, role: "admin" })).toBe(true);
		expect(Value.Check(UserSchema, user)).toBe(true);
		expect(Value.Check(UserSchema, { ...user, role: "guest" })).toBe(false);
	});

	test("admin user schemas share the same union", () => {
		expect(AdminUserSchema.properties.role).toBe(AccountRoleSchema);
	});
});
