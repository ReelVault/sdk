import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	ACCOUNT_NAME_MAX_LENGTH,
	AuthProfileSchema,
	ChangePasswordRequestSchema,
	isValidPassword,
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	PluginAuthBeginChallengeSchema,
	PluginAuthBeginRequestSchema,
	PluginAuthCompleteRequestSchema,
	PluginLoginBodySchema,
	PluginLoginProvidersResponseSchema,
	RegisterRequestSchema,
	SetupAdminRequestSchema,
	USERNAME_MAX_LENGTH,
} from "./auth";

describe("plugin login providers", () => {
	test("a provider always carries its advertised login methods", () => {
		const provider = {
			id: "oidc",
			displayName: "Identity",
			methods: [
				{ id: "password", displayName: "Password", type: "password" },
				{ id: "redirect", displayName: "Sign in with Identity", type: "redirect" },
				{ id: "device", displayName: "Device code", type: "device" },
			],
		};

		expect(Value.Check(PluginLoginProvidersResponseSchema, [provider])).toBe(true);
		expect(Value.Check(PluginLoginProvidersResponseSchema, [{ id: "ldap", displayName: "Company LDAP" }])).toBe(false);
		expect(Value.Check(PluginLoginProvidersResponseSchema, [{ id: "ldap", displayName: "Company LDAP", methods: [] }])).toBe(true);
	});

	test("an unknown login method type is refused", () => {
		const providers = [{ id: "oidc", displayName: "Identity", methods: [{ id: "sso", displayName: "SSO", type: "sso" }] }];

		expect(Value.Check(PluginLoginProvidersResponseSchema, providers)).toBe(false);
	});
});

describe("plugin login body", () => {
	test("the username and password limits the server enforces are the schema limits", () => {
		expect(Value.Check(PluginLoginBodySchema, { username: "ada", password: "secret" })).toBe(true);
		expect(Value.Check(PluginLoginBodySchema, { username: "", password: "secret" })).toBe(false);
		expect(Value.Check(PluginLoginBodySchema, { username: "x".repeat(256), password: "secret" })).toBe(false);
		expect(Value.Check(PluginLoginBodySchema, { username: "ada", password: "" })).toBe(false);
		expect(Value.Check(PluginLoginBodySchema, { username: "ada", password: "x".repeat(1025) })).toBe(false);
	});
});

describe("plugin auth begin request", () => {
	test("a method id is required and bounded, and redirectUri is capped", () => {
		expect(Value.Check(PluginAuthBeginRequestSchema, { methodId: "oidc-redirect" })).toBe(true);
		expect(Value.Check(PluginAuthBeginRequestSchema, { methodId: "oidc-redirect", redirectUri: "https://app.example/auth" })).toBe(true);
		expect(Value.Check(PluginAuthBeginRequestSchema, {})).toBe(false);
		expect(Value.Check(PluginAuthBeginRequestSchema, { methodId: "" })).toBe(false);
		expect(Value.Check(PluginAuthBeginRequestSchema, { methodId: "x".repeat(65) })).toBe(false);
		expect(Value.Check(PluginAuthBeginRequestSchema, { methodId: "oidc", redirectUri: "x".repeat(2049) })).toBe(false);
	});
});

describe("plugin auth begin challenge", () => {
	test("both the redirect and the device challenge shapes are accepted", () => {
		expect(Value.Check(PluginAuthBeginChallengeSchema, { type: "redirect", url: "https://idp.example/authorize", state: "s-1" })).toBe(
			true,
		);
		expect(
			Value.Check(PluginAuthBeginChallengeSchema, {
				type: "device",
				deviceCode: "dc-1",
				verificationUrl: "https://idp.example/device",
				expiresIn: 900,
			}),
		).toBe(true);
	});

	test("a device challenge without its verification url or expiry is refused", () => {
		expect(Value.Check(PluginAuthBeginChallengeSchema, { type: "device", deviceCode: "dc-1", expiresIn: 900 })).toBe(false);
		expect(
			Value.Check(PluginAuthBeginChallengeSchema, { type: "device", deviceCode: "dc-1", verificationUrl: "https://idp.example" }),
		).toBe(false);
		expect(Value.Check(PluginAuthBeginChallengeSchema, { type: "redirect", url: "https://idp.example" })).toBe(false);
	});
});

describe("plugin auth complete request", () => {
	test("the echoed flow values stay within the bounds the server enforces", () => {
		expect(
			Value.Check(PluginAuthCompleteRequestSchema, {
				methodId: "oidc-redirect",
				state: "s-1",
				code: "code-1",
				params: { session_state: "opaque" },
			}),
		).toBe(true);
		expect(Value.Check(PluginAuthCompleteRequestSchema, { methodId: "device", deviceCode: "dc-1" })).toBe(true);
		expect(Value.Check(PluginAuthCompleteRequestSchema, { state: "s-1" })).toBe(false);
		expect(Value.Check(PluginAuthCompleteRequestSchema, { methodId: "oidc", state: "x".repeat(513) })).toBe(false);
		expect(Value.Check(PluginAuthCompleteRequestSchema, { methodId: "oidc", code: "x".repeat(4097) })).toBe(false);
		expect(Value.Check(PluginAuthCompleteRequestSchema, { methodId: "oidc", deviceCode: "x".repeat(513) })).toBe(false);
	});
});

describe("account password rules", () => {
	test("bounds match the server's password length rule", () => {
		expect(PASSWORD_MIN_LENGTH).toBe(8);
		expect(PASSWORD_MAX_LENGTH).toBe(128);
		expect(RegisterRequestSchema.properties.password.minLength).toBe(PASSWORD_MIN_LENGTH);
		expect(RegisterRequestSchema.properties.password.maxLength).toBe(PASSWORD_MAX_LENGTH);
		expect(SetupAdminRequestSchema.properties.password.minLength).toBe(PASSWORD_MIN_LENGTH);
		expect(SetupAdminRequestSchema.properties.password.maxLength).toBe(PASSWORD_MAX_LENGTH);
		expect(ChangePasswordRequestSchema.properties.newPassword.minLength).toBe(PASSWORD_MIN_LENGTH);
		expect(ChangePasswordRequestSchema.properties.newPassword.maxLength).toBe(PASSWORD_MAX_LENGTH);
	});

	test("the 128-character cap is enforced where a password is set, and 128 is still accepted", () => {
		const atCap = "a".repeat(PASSWORD_MAX_LENGTH);
		const overCap = "a".repeat(PASSWORD_MAX_LENGTH + 1);

		expect(Value.Check(RegisterRequestSchema, { email: "ada@example.com", password: atCap, username: "ada" })).toBe(true);
		expect(Value.Check(RegisterRequestSchema, { email: "ada@example.com", password: overCap, username: "ada" })).toBe(false);
		expect(Value.Check(SetupAdminRequestSchema, { name: "Ada", email: "ada@example.com", password: atCap })).toBe(true);
		expect(Value.Check(SetupAdminRequestSchema, { name: "Ada", email: "ada@example.com", password: overCap })).toBe(false);
		expect(Value.Check(ChangePasswordRequestSchema, { currentPassword: "old-password", newPassword: atCap })).toBe(true);
		expect(Value.Check(ChangePasswordRequestSchema, { currentPassword: "old-password", newPassword: overCap })).toBe(false);
	});

	test("username and name fields declare their maximum lengths", () => {
		expect(USERNAME_MAX_LENGTH).toBe(32);
		expect(ACCOUNT_NAME_MAX_LENGTH).toBe(100);

		const usernameAtCap = "u".repeat(USERNAME_MAX_LENGTH);
		expect(Value.Check(RegisterRequestSchema, { email: "ada@example.com", password: "password-1", username: usernameAtCap })).toBe(true);
		expect(
			Value.Check(RegisterRequestSchema, {
				email: "ada@example.com",
				password: "password-1",
				username: "u".repeat(USERNAME_MAX_LENGTH + 1),
			}),
		).toBe(false);

		const nameAtCap = "n".repeat(ACCOUNT_NAME_MAX_LENGTH);
		expect(Value.Check(SetupAdminRequestSchema, { name: nameAtCap, email: "ada@example.com", password: "password-1" })).toBe(true);
		expect(
			Value.Check(SetupAdminRequestSchema, {
				name: "n".repeat(ACCOUNT_NAME_MAX_LENGTH + 1),
				email: "ada@example.com",
				password: "password-1",
			}),
		).toBe(false);

		expect(Value.Check(AuthProfileSchema.properties.name, nameAtCap)).toBe(true);
		expect(Value.Check(AuthProfileSchema.properties.name, "n".repeat(ACCOUNT_NAME_MAX_LENGTH + 1))).toBe(false);
	});

	test("accepts 8-128 characters and rejects shorter, longer and empty passwords", () => {
		expect(isValidPassword("")).toBe(false);
		expect(isValidPassword("123")).toBe(false);
		expect(isValidPassword("1234")).toBe(false);
		expect(isValidPassword("1234567")).toBe(false);
		expect(isValidPassword("12345678")).toBe(true);
		expect(isValidPassword("123456789")).toBe(true);
		expect(isValidPassword("hasło123")).toBe(true);
		expect(isValidPassword(" ".repeat(PASSWORD_MIN_LENGTH))).toBe(true);
		expect(isValidPassword("a".repeat(PASSWORD_MAX_LENGTH))).toBe(true);
		expect(isValidPassword("a".repeat(PASSWORD_MAX_LENGTH + 1))).toBe(false);
	});
});
