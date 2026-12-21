import { describe, expect, test } from "bun:test";

import {
	PLUGIN_AUTH_PROVIDER_ID_PATTERN,
	PLUGIN_AUTH_PROVIDER_MAX_DISPLAY_NAME_LENGTH,
	PLUGIN_AUTH_PROVIDER_MAX_FIELD_LENGTH,
	PLUGIN_AUTH_PROVIDER_MAX_METHOD_ID_LENGTH,
	PLUGIN_AUTH_PROVIDER_MAX_METHODS,
	PLUGIN_AUTH_PROVIDER_METHOD_ID_PATTERN,
	PLUGIN_PROFILE_POLICY_RULE_MAX_ARRAY_ITEMS,
	PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH,
	PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH,
	PLUGIN_PROFILE_POLICY_RULE_MAX_STRING_LENGTH,
} from "../common/plugin-runtime-limits";
import type { PluginAuthProvider } from "./auth-providers";
import type { PluginPolicyRuleInput } from "./profile-policies";
import type { PluginValidationRefusal } from "./validation";
import {
	validateCronExpression,
	validateFrameExtractionRequest,
	validatePluginAuthProviderRegistration,
	validatePluginProfilePolicyRuleDefault,
	validateSpriteExtractionRequest,
} from "./validation";

describe("validateFrameExtractionRequest", () => {
	test("accepts a minimal valid request and rejects each bound with the production message", () => {
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0 })).toBeNull();
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 1000, width: 3840 })).toBeNull();

		expect(validateFrameExtractionRequest({ mediaFileId: "", timeMs: 0 })).toBe("Frame extraction failed: 'mediaFileId' is required.");
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: -1 })).toBe(
			"Frame extraction failed: 'timeMs' must be a non-negative finite number (received: -1).",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: Number.NaN })).toBe(
			"Frame extraction failed: 'timeMs' must be a non-negative finite number (received: NaN).",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0, width: 63 })).toBe(
			"Frame extraction failed: 'width' (63) must be an integer between 64 and 3840 px.",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0, width: 3841 })).toBe(
			"Frame extraction failed: 'width' (3841) must be an integer between 64 and 3840 px.",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0, width: 100.5 })).toBe(
			"Frame extraction failed: 'width' (100.5) must be an integer between 64 and 3840 px.",
		);
	});
});

describe("validateSpriteExtractionRequest", () => {
	const valid = { mediaFileId: "mf-1", timeMs: [0, 1000], width: 320, height: 180, columns: 2 };

	test("accepts a valid request and rejects each bound with the production message", () => {
		expect(validateSpriteExtractionRequest(valid)).toBeNull();

		expect(validateSpriteExtractionRequest({ ...valid, mediaFileId: "" })).toBe("Sprite extraction failed: 'mediaFileId' is required.");
		expect(validateSpriteExtractionRequest({ ...valid, timeMs: [] })).toBe("Sprite extraction failed: 'timeMs' array cannot be empty.");
		expect(validateSpriteExtractionRequest({ ...valid, timeMs: Array.from({ length: 101 }, (_, index) => index), columns: 1 })).toBe(
			"Sprite extraction failed: 'timeMs' contains 101 frames, which exceeds the max limit of 100 frames per sprite sheet.",
		);
		expect(validateSpriteExtractionRequest({ ...valid, timeMs: [0, -1] })).toBe(
			"Sprite extraction failed: 'timeMs' array must contain only non-negative finite millisecond numbers.",
		);
		expect(validateSpriteExtractionRequest({ ...valid, width: 1921 })).toBe(
			"Sprite extraction failed: frame dimensions (1921x180) must be integers from 64px to 1920x1080px.",
		);
		expect(validateSpriteExtractionRequest({ ...valid, columns: 3 })).toBe(
			"Sprite extraction failed: 'columns' (3) must be an integer between 1 and the total frame count (2).",
		);
		// 1920x1080 in a 10x10 grid is 207,360,000 pixels, past the 16,000,000 cap.
		expect(
			validateSpriteExtractionRequest({
				mediaFileId: "mf-1",
				timeMs: Array.from({ length: 100 }, (_, index) => index),
				width: 1920,
				height: 1080,
				columns: 10,
			}),
		).toBe("Sprite extraction failed: total sprite resolution (207360000 pixels) exceeds the maximum limit of 16000000 pixels.");
	});
});

describe("shared auth-provider and profile-policy limits", () => {
	test("pins the production bounds and patterns as literals", () => {
		expect(PLUGIN_AUTH_PROVIDER_ID_PATTERN.source).toBe("^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$");
		expect(PLUGIN_AUTH_PROVIDER_METHOD_ID_PATTERN.source).toBe("^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$");
		expect(PLUGIN_AUTH_PROVIDER_MAX_METHOD_ID_LENGTH).toBe(64);
		expect(PLUGIN_AUTH_PROVIDER_MAX_DISPLAY_NAME_LENGTH).toBe(200);
		expect(PLUGIN_AUTH_PROVIDER_MAX_METHODS).toBe(8);
		expect(PLUGIN_AUTH_PROVIDER_MAX_FIELD_LENGTH).toBe(512);
		expect(PLUGIN_PROFILE_POLICY_RULE_MAX_STRING_LENGTH).toBe(200);
		expect(PLUGIN_PROFILE_POLICY_RULE_MAX_ARRAY_ITEMS).toBe(500);
		expect(PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH).toBe(120);
		expect(PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH).toBe(500);
	});
});

describe("validatePluginAuthProviderRegistration", () => {
	const authenticate = async () => null;
	const begin = async () => null;
	const complete = async () => null;

	test("accepts a password provider, trims and freezes it, and derives its method", () => {
		const validation = validatePluginAuthProviderRegistration({ id: "ldap", displayName: "  LDAP  ", authenticate });

		expect(validation.ok).toBe(true);
		if (!validation.ok) return;
		expect(validation.provider.id).toBe("ldap");
		expect(validation.provider.displayName).toBe("LDAP");
		expect(Object.isFrozen(validation.provider)).toBe(true);
		expect(validation.methods).toEqual([{ id: "password", displayName: "Password", type: "password" }]);
		expect(Object.isFrozen(validation.methods)).toBe(true);
		expect(Object.isFrozen(validation.methods[0])).toBe(true);
	});

	test("derives the external method for an interactive-only provider and both for a dual-flow provider", () => {
		const interactive = validatePluginAuthProviderRegistration({ id: "sso", displayName: " SSO ", begin, complete });
		expect(interactive.ok).toBe(true);
		if (interactive.ok) expect(interactive.methods).toEqual([{ id: "external", displayName: "SSO", type: "redirect" }]);

		const dual = validatePluginAuthProviderRegistration({ id: "both", displayName: "Both", authenticate, begin, complete });
		expect(dual.ok).toBe(true);
		if (dual.ok) expect(dual.methods.map((method) => method.id)).toEqual(["password", "external"]);
	});

	test("accepts provider-supplied descriptors at the boundaries and trims their fields", () => {
		const eight = Array.from({ length: 8 }, (_, index) => ({
			id: `m${index}`,
			displayName: `Method ${index}`,
			type: "password" as const,
		}));
		const validation = validatePluginAuthProviderRegistration({
			id: "a".repeat(128),
			displayName: "x".repeat(200),
			authenticate,
			getMethods: () => [{ id: "  m".trim(), displayName: "  Padded  ", type: "password" }, ...eight.slice(1)],
		});

		expect(validation.ok).toBe(true);
		if (!validation.ok) return;
		expect(validation.methods).toHaveLength(8);
		expect(validation.methods[0]).toEqual({ id: "m", displayName: "Padded", type: "password" });
	});

	test("refuses malformed providers with the production codes and messages, in production order", () => {
		const refusals: Array<[unknown, PluginValidationRefusal["code"], string]> = [
			[null, "plugin.auth_provider_id_invalid", "Plugin auth provider id is invalid"],
			[[], "plugin.auth_provider_id_invalid", "Plugin auth provider id is invalid"],
			[{ id: "bad id", displayName: "Bad", authenticate }, "plugin.auth_provider_id_invalid", "Plugin auth provider id is invalid"],
			[{ id: "a".repeat(129), displayName: "Bad", authenticate }, "plugin.auth_provider_id_invalid", "Plugin auth provider id is invalid"],
			[{ id: "-leading", displayName: "   ", authenticate }, "plugin.auth_provider_id_invalid", "Plugin auth provider id is invalid"],
			[
				{ id: "blank-name", displayName: "   ", authenticate },
				"plugin.auth_provider_name_invalid",
				"Plugin auth provider display name is invalid",
			],
			[
				{ id: "long-name", displayName: "x".repeat(201), authenticate },
				"plugin.auth_provider_name_invalid",
				"Plugin auth provider display name is invalid",
			],
			[
				{ id: "methods", displayName: "Methods", getMethods: "nope", authenticate },
				"plugin.auth_provider_methods_invalid",
				"Plugin auth provider getMethods is invalid",
			],
			[
				{ id: "claims", displayName: "Claims", mapClaims: "nope", authenticate },
				"plugin.auth_provider_claims_invalid",
				"Plugin auth provider mapClaims is invalid",
			],
			[
				{ id: "flow", displayName: "Flow", begin },
				"plugin.auth_provider_flow_invalid",
				"Plugin auth provider begin/complete must be implemented together",
			],
			[
				{ id: "no-flow", displayName: "No Flow" },
				"plugin.auth_provider_authenticate_invalid",
				"Plugin auth provider authenticate is missing",
			],
		];

		for (const [provider, code, message] of refusals) {
			expect(validatePluginAuthProviderRegistration(provider as PluginAuthProvider)).toEqual({ ok: false, refusal: { code, message } });
		}
	});

	test("refuses invalid method descriptors with the production messages, in production order", () => {
		const nine = Array.from({ length: 9 }, (_, index) => ({ id: `m${index}`, displayName: `M${index}`, type: "password" as const }));
		const cases: Array<[() => unknown, string]> = [
			[() => [], "Plugin auth provider methods are invalid"],
			[() => "nope", "Plugin auth provider methods are invalid"],
			[() => nine, "Plugin auth provider methods are invalid"],
			[
				() => {
					throw new Error("unreadable");
				},
				"Plugin auth provider methods could not be read",
			],
			[() => ["password"], "Plugin auth provider method is invalid"],
			[() => [{ id: "bad id", displayName: "Bad", type: "password" }], "Plugin auth provider method is invalid"],
			[() => [{ id: "a".repeat(65), displayName: "Long", type: "password" }], "Plugin auth provider method is invalid"],
			[() => [{ id: "ok", displayName: "x".repeat(201), type: "password" }], "Plugin auth provider method is invalid"],
			[() => [{ id: "ok", displayName: "x".repeat(513), type: "password" }], "Plugin auth provider method is invalid"],
			[() => [{ id: "ok", displayName: "Ok", type: "magic" }], "Plugin auth provider method type is invalid"],
			[
				() => [
					{ id: "password", displayName: "Password", type: "password" },
					{ id: "password", displayName: "Again", type: "redirect" },
				],
				"Plugin auth provider method has no matching flow",
			],
			[
				() => [
					{ id: "password", displayName: "Password", type: "password" },
					{ id: "password", displayName: "Again", type: "password" },
				],
				"Plugin auth provider method id is duplicated",
			],
		];

		for (const [getMethods, message] of cases) {
			expect(
				validatePluginAuthProviderRegistration({
					id: "p",
					displayName: "P",
					authenticate,
					getMethods: getMethods as NonNullable<PluginAuthProvider["getMethods"]>,
				}),
			).toEqual({
				ok: false,
				refusal: { code: "plugin.auth_provider_methods_invalid", message },
			});
		}

		// A password descriptor on an interactive-only provider advertises a flow it cannot serve.
		expect(
			validatePluginAuthProviderRegistration({
				id: "sso",
				displayName: "SSO",
				begin,
				complete,
				getMethods: () => [{ id: "password", displayName: "Password", type: "password" }],
			}),
		).toEqual({
			ok: false,
			refusal: { code: "plugin.auth_provider_methods_invalid", message: "Plugin auth provider method has no matching flow" },
		});
	});
});

describe("validatePluginProfilePolicyRuleDefault", () => {
	const typeMismatch: PluginValidationRefusal = {
		code: "profile_policy.rule_invalid_default",
		message: "Profile policy rule default does not match its type",
	};
	const ownValidation: PluginValidationRefusal = {
		code: "profile_policy.rule_invalid_default",
		message: "Profile policy rule default does not pass its own validation",
	};

	test("accepts boundary defaults for every rule type", () => {
		const valid: PluginPolicyRuleInput[] = [
			{ key: "enabled", type: "boolean", default: true },
			{ key: "cap", type: "number", min: 0, max: 10, default: 10 },
			{ key: "cap", type: "number", default: Number.MAX_SAFE_INTEGER },
			{ key: "label", type: "string", default: "x".repeat(200) },
			{ key: "label", type: "string", default: "" },
			{ key: "mode", type: "enum", default: "auto", options: ["auto", "manual"] },
			{ key: "tags", type: "string_array", default: Array.from({ length: 500 }, (_, index) => `item-${index}`) },
			{ key: "tags", type: "string_array", default: ["  padded  "] },
		];

		for (const rule of valid) expect(validatePluginProfilePolicyRuleDefault(rule)).toBeNull();
	});

	test("refuses a default of the wrong type before the rule's own validation", () => {
		const mismatched: PluginPolicyRuleInput[] = [
			{ key: "enabled", type: "boolean", default: "yes" },
			{ key: "cap", type: "number", default: "high" },
			{ key: "label", type: "string", default: 7 },
			{ key: "mode", type: "enum", default: "a" },
			{ key: "mode", type: "enum", default: "a", options: [] },
			{ key: "tags", type: "string_array", default: "a,b" },
			{ key: "mystery", type: "mystery", default: true } as unknown as PluginPolicyRuleInput,
		];

		for (const rule of mismatched) expect(validatePluginProfilePolicyRuleDefault(rule)).toEqual(typeMismatch);
	});

	test("refuses defaults that fail the rule's own validation with the production message", () => {
		const invalid: PluginPolicyRuleInput[] = [
			{ key: "cap", type: "number", default: Number.NaN },
			{ key: "cap", type: "number", default: Number.POSITIVE_INFINITY },
			{ key: "cap", type: "number", min: 0, max: 10, default: 11 },
			{ key: "cap", type: "number", min: 0, max: 10, default: -1 },
			{ key: "label", type: "string", default: "x".repeat(201) },
			{ key: "mode", type: "enum", default: "other", options: ["auto", "manual"] },
			{ key: "tags", type: "string_array", default: Array.from({ length: 501 }, (_, index) => `item-${index}`) },
			{ key: "tags", type: "string_array", default: ["ok", "  "] },
			{ key: "tags", type: "string_array", default: ["x".repeat(201)] },
			{ key: "tags", type: "string_array", default: [7] } as unknown as PluginPolicyRuleInput,
		];

		for (const rule of invalid) expect(validatePluginProfilePolicyRuleDefault(rule)).toEqual(ownValidation);
	});
});

describe("validateCronExpression", () => {
	test("accepts valid expressions and rejects malformed ones with the production message", () => {
		for (const expression of ["* * * * *", "0 9 * * 1-5", "*/15 0-23/2 1,15 * 0", "30 4 1 * *"]) {
			expect(validateCronExpression(expression)).toBeNull();
		}

		for (const expression of [
			"61 * * * *",
			"* * * *",
			"* * * * * *",
			"*/0 * * * *",
			"*/2/3 * * * *",
			"1-2-3 * * * *",
			"5-1 * * * *",
			"0 24 * * *",
		]) {
			expect(validateCronExpression(expression)).toBe(`Invalid cron expression: ${expression}`);
		}
	});
});
