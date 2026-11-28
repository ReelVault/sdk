import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
	type AdminCreateUserProfile,
	AdminCreateUserProfileSchema,
	type AdminUpdateUserProfile,
	AdminUpdateUserProfileSchema,
	AdminUserProfileSchema,
} from "./admin";
import { type AuthProfile, AuthProfileSchema } from "./auth";
import {
	type CreateProfile,
	CreateProfileSchema,
	type Profile,
	ProfileSchema,
	type UpdateProfile,
	UpdateProfileSchema,
} from "./profile.types";

/** Contract checks for the kids flag on R8: omitted means false, and older responses still validate. */

const timestamps = { createdAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date("2026-01-02T00:00:00Z") };
const authTimestamps = { createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z" };
const profile = { id: "p-1", userId: "u-1", name: "Main", avatarUrl: null, pin: null };

describe("kids flag on profile schemas", () => {
	test("profiles accept both boolean literals and an omitted flag", () => {
		expect(Value.Check(ProfileSchema, { ...profile, kids: true, ...timestamps })).toBe(true);
		expect(Value.Check(ProfileSchema, { ...profile, kids: false, ...timestamps })).toBe(true);
		expect(Value.Check(ProfileSchema, { ...profile, ...timestamps })).toBe(true);
	});

	test("an omitted kids flag defaults to false on stored profiles", () => {
		expect(Value.Default(ProfileSchema, { ...profile, ...timestamps })).toEqual({ ...profile, kids: false, ...timestamps });
	});

	test("create and update bodies accept the flag and default it to false", () => {
		for (const schema of [CreateProfileSchema, UpdateProfileSchema]) {
			expect(Value.Check(schema, { name: "Kids", kids: true })).toBe(true);
			expect(Value.Check(schema, { name: "Kids", kids: false })).toBe(true);
			expect(Value.Check(schema, { name: "Kids" })).toBe(true);
			expect(Value.Check(schema, { name: "Kids", kids: "yes" })).toBe(false);
			expect(Value.Default(schema, { name: "Kids" })).toEqual({ name: "Kids", kids: false });
		}
	});

	test("admin create and update bodies carry the same optional flag", () => {
		for (const schema of [AdminCreateUserProfileSchema, AdminUpdateUserProfileSchema]) {
			expect(Value.Check(schema, { name: "Kids", kids: true })).toBe(true);
			expect(Value.Check(schema, { name: "Kids", kids: false })).toBe(true);
			expect(Value.Check(schema, { name: "Kids" })).toBe(true);
			expect(Value.Default(schema, { name: "Kids" })).toEqual({ name: "Kids", kids: false });
		}
	});

	test("admin profile responses stay valid without the flag and default it to false", () => {
		const stored = { id: "p-1", userId: "u-1", name: "Main", avatarUrl: null, hasPin: false, ...authTimestamps };

		expect(Value.Check(AdminUserProfileSchema, stored)).toBe(true);
		expect(Value.Check(AdminUserProfileSchema, { ...stored, kids: true })).toBe(true);
		expect(Value.Default(AdminUserProfileSchema, stored)).toEqual({ ...stored, kids: false });
	});
});

describe("kids flag on the session profile", () => {
	const sessionProfile = { id: "p-1", userId: "u-1", name: "Main", avatarUrl: null, ...authTimestamps };

	test("the public session profile carries a required boolean flag", () => {
		expect(Value.Check(AuthProfileSchema, { ...sessionProfile, kids: true })).toBe(true);
		expect(Value.Check(AuthProfileSchema, { ...sessionProfile, kids: false })).toBe(true);
		expect(Value.Check(AuthProfileSchema, sessionProfile)).toBe(false);
		expect(Value.Check(AuthProfileSchema, { ...sessionProfile, kids: "false" })).toBe(false);
	});
});

describe("kids flag type assignments", () => {
	test("the flag is assignable to the public profile types and optional on writes", () => {
		const kidsProfile: Profile = { ...profile, kids: true, ...timestamps };
		const legacyProfile: Profile = { ...profile, ...timestamps };
		const createKids: CreateProfile = { name: "Kids", kids: true };
		const createDefault: CreateProfile = { name: "Kids" };
		const updateKids: UpdateProfile = { kids: false };
		const updateDefault: UpdateProfile = {};
		const adminCreateKids: AdminCreateUserProfile = { name: "Kids", kids: true };
		const adminUpdateKids: AdminUpdateUserProfile = { kids: false };
		const sessionKids: AuthProfile = {
			id: "p-1",
			userId: "u-1",
			name: "Kids",
			avatarUrl: null,
			kids: true,
			...authTimestamps,
		};

		expect(
			[kidsProfile, legacyProfile, createKids, createDefault, updateKids, updateDefault, adminCreateKids, adminUpdateKids, sessionKids]
				.length,
		).toBe(9);
	});
});
