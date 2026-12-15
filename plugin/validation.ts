import type { ErrorCode } from "../common/errors";
import {
	PLUGIN_FFMPEG_MAX_FRAME_DIMENSION as MAX_FRAME_DIMENSION,
	PLUGIN_FFMPEG_MAX_SPRITE_FRAMES as MAX_SPRITE_FRAMES,
	PLUGIN_FFMPEG_MAX_SPRITE_HEIGHT as MAX_SPRITE_HEIGHT,
	PLUGIN_FFMPEG_MAX_SPRITE_PIXELS as MAX_SPRITE_PIXELS,
	PLUGIN_FFMPEG_MAX_SPRITE_WIDTH as MAX_SPRITE_WIDTH,
	PLUGIN_FFMPEG_MIN_FRAME_DIMENSION as MIN_FRAME_DIMENSION,
	PLUGIN_AUTH_PROVIDER_ID_PATTERN,
	PLUGIN_AUTH_PROVIDER_MAX_DISPLAY_NAME_LENGTH,
	PLUGIN_AUTH_PROVIDER_MAX_FIELD_LENGTH,
	PLUGIN_AUTH_PROVIDER_MAX_METHOD_ID_LENGTH,
	PLUGIN_AUTH_PROVIDER_MAX_METHODS,
	PLUGIN_AUTH_PROVIDER_METHOD_ID_PATTERN,
	PLUGIN_PROFILE_POLICY_RULE_MAX_ARRAY_ITEMS,
	PLUGIN_PROFILE_POLICY_RULE_MAX_STRING_LENGTH,
} from "../common/plugin-runtime-limits";
import type { PluginAuthMethod, PluginAuthProvider } from "./auth-providers";
import type { FrameExtractionRequest, SpriteExtractionRequest } from "./media-analysis";
import type { PluginPolicyRuleInput } from "./profile-policies";

/**
 * Pure request validators shared by the server capability and the in-memory
 * test host, so both refuse exactly the same requests. Each returns the
 * refusal message, or `null` when the request is valid; callers map the
 * message onto their own error type (the server's `DomainError`, the test
 * host's `PluginTestHostError`) with the established code
 * (`plugin.ffmpeg.invalid_request` / `worker.cron_invalid`).
 */

/** The refusal message of a failed validation, or `null` when the request is valid. */
export type PluginValidationMessage = string | null;

/**
 * One refusal with the production error code and message. Validators that can
 * fail for several distinct reasons (auth-provider registration, profile
 * policy rules) return this instead of a bare message, so callers map it onto
 * their own error type (`DomainError` on the server, `PluginTestHostError` in
 * the test host) without losing which production refusal fired. The category
 * is `validation` for every refusal these validators produce.
 */
export interface PluginValidationRefusal {
	readonly code: ErrorCode;
	readonly message: string;
}

/** One refusal, routed through a `string` return so every branch widens alike. */
function invalid(message: string): string {
	return message;
}

/** The frame-extraction bounds check; `null` means the request may run. */
export function validateFrameExtractionRequest(request: FrameExtractionRequest): PluginValidationMessage {
	if (!request.mediaFileId) return invalid("Frame extraction failed: 'mediaFileId' is required.");
	if (!Number.isFinite(request.timeMs) || request.timeMs < 0) {
		return invalid(`Frame extraction failed: 'timeMs' must be a non-negative finite number (received: ${request.timeMs}).`);
	}
	if (
		request.width !== undefined &&
		(!Number.isInteger(request.width) || request.width < MIN_FRAME_DIMENSION || request.width > MAX_FRAME_DIMENSION)
	) {
		return invalid(
			`Frame extraction failed: 'width' (${request.width}) must be an integer between ${MIN_FRAME_DIMENSION} and ${MAX_FRAME_DIMENSION} px.`,
		);
	}

	return null;
}

/** The sprite-extraction bounds check; `null` means the request may run. */
export function validateSpriteExtractionRequest(request: SpriteExtractionRequest): PluginValidationMessage {
	if (!request.mediaFileId) return invalid("Sprite extraction failed: 'mediaFileId' is required.");
	if (!Array.isArray(request.timeMs) || request.timeMs.length === 0) {
		return invalid("Sprite extraction failed: 'timeMs' array cannot be empty.");
	}
	if (request.timeMs.length > MAX_SPRITE_FRAMES) {
		return invalid(
			`Sprite extraction failed: 'timeMs' contains ${request.timeMs.length} frames, which exceeds the max limit of ${MAX_SPRITE_FRAMES} frames per sprite sheet.`,
		);
	}
	if (request.timeMs.some((timeMs) => !Number.isFinite(timeMs) || timeMs < 0)) {
		return invalid("Sprite extraction failed: 'timeMs' array must contain only non-negative finite millisecond numbers.");
	}
	if (
		!(Number.isInteger(request.width) && Number.isInteger(request.height)) ||
		request.width < MIN_FRAME_DIMENSION ||
		request.width > MAX_SPRITE_WIDTH ||
		request.height < MIN_FRAME_DIMENSION ||
		request.height > MAX_SPRITE_HEIGHT
	) {
		return invalid(
			`Sprite extraction failed: frame dimensions (${request.width}x${request.height}) must be integers from ${MIN_FRAME_DIMENSION}px to ${MAX_SPRITE_WIDTH}x${MAX_SPRITE_HEIGHT}px.`,
		);
	}

	if (!Number.isInteger(request.columns) || request.columns < 1 || request.columns > request.timeMs.length) {
		return invalid(
			`Sprite extraction failed: 'columns' (${request.columns}) must be an integer between 1 and the total frame count (${request.timeMs.length}).`,
		);
	}

	const rows = Math.ceil(request.timeMs.length / request.columns);
	const totalPixels = request.width * request.columns * request.height * rows;
	if (totalPixels > MAX_SPRITE_PIXELS) {
		return invalid(
			`Sprite extraction failed: total sprite resolution (${totalPixels} pixels) exceeds the maximum limit of ${MAX_SPRITE_PIXELS} pixels.`,
		);
	}

	return null;
}

/** Cron field ranges (minute, hour, day of month, month, day of week). */
const CRON_RANGES: ReadonlyArray<readonly [number, number]> = [
	[0, 59],
	[0, 23],
	[1, 31],
	[1, 12],
	[0, 6],
];
const CRON_NUMBER_PATTERN = /^\d+$/;
const CRON_FIELD_SEPARATOR = /\s+/;

function isCronFieldValid(field: string, min: number, max: number): boolean {
	for (const part of field.split(",")) {
		const [rangePart, stepPart, extraPart] = part.split("/");
		if (!rangePart || extraPart) return false;

		if (stepPart && (!CRON_NUMBER_PATTERN.test(stepPart) || Number(stepPart) < 1)) return false;

		if (rangePart === "*") continue;

		const range = rangePart.split("-");
		if (range.length > 2 || !range.every((value) => CRON_NUMBER_PATTERN.test(value))) return false;

		const start = Number(range[0]);
		const end = Number(range[1] ?? range[0]);
		if (start < min || end > max || start > end) return false;
	}

	return true;
}

function isRecordValue(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Bounded trimmed text for an auth method descriptor field, or `undefined` when blank or over-long. */
function boundedAuthMethodText(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim();
	if (trimmed.length === 0 || trimmed.length > PLUGIN_AUTH_PROVIDER_MAX_FIELD_LENGTH) return undefined;

	return trimmed;
}

/** The outcome of validating one auth-provider registration: the checked provider and its methods, or the refusal. */
export type PluginAuthProviderRegistrationValidation =
	| { readonly ok: true; readonly provider: PluginAuthProvider; readonly methods: readonly PluginAuthMethod[] }
	| { readonly ok: false; readonly refusal: PluginValidationRefusal };

function authProviderRefusal(code: ErrorCode, message: string): PluginAuthProviderRegistrationValidation {
	return { ok: false, refusal: { code, message } };
}

type CheckedAuthProviderMethods =
	| { readonly ok: true; readonly methods: readonly PluginAuthMethod[] }
	| { readonly ok: false; readonly refusal: PluginValidationRefusal };

function methodsRefusal(message: string): CheckedAuthProviderMethods {
	return { ok: false, refusal: { code: "plugin.auth_provider_methods_invalid", message } };
}

/** The method descriptors for a provider whose flows are already checked: its own list, or the derived one. */
function checkedAuthProviderMethods(
	provider: PluginAuthProvider,
	hasPassword: boolean,
	hasInteractive: boolean,
): CheckedAuthProviderMethods {
	let candidates: unknown;
	if (provider.getMethods) {
		try {
			candidates = provider.getMethods();
		} catch {
			return methodsRefusal("Plugin auth provider methods could not be read");
		}
	} else {
		const derived: PluginAuthMethod[] = [];
		if (hasPassword) derived.push({ id: "password", displayName: "Password", type: "password" });
		if (hasInteractive) derived.push({ id: "external", displayName: provider.displayName.trim(), type: "redirect" });
		candidates = derived;
	}

	if (!Array.isArray(candidates) || candidates.length === 0 || candidates.length > PLUGIN_AUTH_PROVIDER_MAX_METHODS) {
		return methodsRefusal("Plugin auth provider methods are invalid");
	}

	const seen = new Set<string>();
	const methods: PluginAuthMethod[] = [];
	for (const raw of candidates as unknown[]) {
		if (!isRecordValue(raw)) return methodsRefusal("Plugin auth provider method is invalid");
		const id = boundedAuthMethodText(raw.id);
		const displayName = boundedAuthMethodText(raw.displayName);
		if (
			!id ||
			id.length > PLUGIN_AUTH_PROVIDER_MAX_METHOD_ID_LENGTH ||
			!PLUGIN_AUTH_PROVIDER_METHOD_ID_PATTERN.test(id) ||
			!displayName ||
			displayName.length > PLUGIN_AUTH_PROVIDER_MAX_DISPLAY_NAME_LENGTH
		) {
			return methodsRefusal("Plugin auth provider method is invalid");
		}
		if (raw.type !== "password" && raw.type !== "redirect" && raw.type !== "device") {
			return methodsRefusal("Plugin auth provider method type is invalid");
		}
		// A method that advertises a flow the provider cannot serve would fail at
		// login time; refuse the registration instead (fail closed at the boundary).
		if (raw.type === "password" ? !hasPassword : !hasInteractive) {
			return methodsRefusal("Plugin auth provider method has no matching flow");
		}
		if (seen.has(id)) return methodsRefusal("Plugin auth provider method id is duplicated");
		seen.add(id);
		methods.push(Object.freeze({ id, displayName, type: raw.type }));
	}

	return { ok: true, methods: Object.freeze(methods) };
}

/**
 * The production auth-provider registration gates, in production order: a
 * well-formed id, a bounded display name, function-valued `getMethods` /
 * `mapClaims` when present, `begin`/`complete` together, at least one flow,
 * then the method descriptors (derived from the implemented flows when
 * `getMethods` is absent; otherwise 1–8 descriptors with unique bounded ids
 * and display names, a known type, and a type matching a flow the provider
 * actually implements). On success the provider is a frozen copy with
 * trimmed id and name and the methods are frozen, exactly as the server bus
 * stores them.
 */
export function validatePluginAuthProviderRegistration(provider: PluginAuthProvider): PluginAuthProviderRegistrationValidation {
	// A plugin is a runtime value: gate on the unknown shape before trusting its fields.
	const candidate: unknown = provider;
	if (!isRecordValue(candidate) || typeof candidate.id !== "string" || !PLUGIN_AUTH_PROVIDER_ID_PATTERN.test(candidate.id)) {
		return authProviderRefusal("plugin.auth_provider_id_invalid", "Plugin auth provider id is invalid");
	}
	if (
		typeof candidate.displayName !== "string" ||
		candidate.displayName.trim().length === 0 ||
		candidate.displayName.trim().length > PLUGIN_AUTH_PROVIDER_MAX_DISPLAY_NAME_LENGTH
	) {
		return authProviderRefusal("plugin.auth_provider_name_invalid", "Plugin auth provider display name is invalid");
	}
	if (provider.getMethods !== undefined && typeof provider.getMethods !== "function") {
		return authProviderRefusal("plugin.auth_provider_methods_invalid", "Plugin auth provider getMethods is invalid");
	}
	if (provider.mapClaims !== undefined && typeof provider.mapClaims !== "function") {
		return authProviderRefusal("plugin.auth_provider_claims_invalid", "Plugin auth provider mapClaims is invalid");
	}

	const hasPassword = typeof provider.authenticate === "function";
	const hasBegin = typeof provider.begin === "function";
	const hasComplete = typeof provider.complete === "function";
	if (hasBegin !== hasComplete) {
		return authProviderRefusal("plugin.auth_provider_flow_invalid", "Plugin auth provider begin/complete must be implemented together");
	}
	// Keeps the historical code for a provider with no usable flow at all.
	if (!(hasPassword || hasBegin || hasComplete)) {
		return authProviderRefusal("plugin.auth_provider_authenticate_invalid", "Plugin auth provider authenticate is missing");
	}
	const checkedMethods = checkedAuthProviderMethods(provider, hasPassword, hasBegin && hasComplete);
	if (!checkedMethods.ok) return { ok: false, refusal: checkedMethods.refusal };

	const checked = Object.freeze({ ...provider, id: provider.id.trim(), displayName: provider.displayName.trim() });

	return { ok: true, provider: checked, methods: checkedMethods.methods };
}

const PROFILE_POLICY_RULE_TYPE_MISMATCH: PluginValidationRefusal = {
	code: "profile_policy.rule_invalid_default",
	message: "Profile policy rule default does not match its type",
};
const PROFILE_POLICY_RULE_OWN_VALIDATION_FAILED: PluginValidationRefusal = {
	code: "profile_policy.rule_invalid_default",
	message: "Profile policy rule default does not pass its own validation",
};

/**
 * The production profile-policy rule default gates, in production order: the
 * default must first match its declared type, then pass the rule's own value
 * validation (a finite number inside `[min, max]`, a string of at most 200
 * chars, an enum default among its options, a string array of at most 500
 * trimmed non-empty items of at most 200 chars). Both refusals carry the
 * code `profile_policy.rule_invalid_default`; callers add the rule key as
 * the error param. A mismatch is refused here, not at first use.
 */
export function validatePluginProfilePolicyRuleDefault(rule: PluginPolicyRuleInput): PluginValidationRefusal | null {
	switch (rule.type) {
		case "boolean":
			return typeof rule.default === "boolean" ? null : PROFILE_POLICY_RULE_TYPE_MISMATCH;
		case "number": {
			if (typeof rule.default !== "number") return PROFILE_POLICY_RULE_TYPE_MISMATCH;
			const valid =
				Number.isFinite(rule.default) &&
				rule.default >= (rule.min ?? Number.MIN_SAFE_INTEGER) &&
				rule.default <= (rule.max ?? Number.MAX_SAFE_INTEGER);

			return valid ? null : PROFILE_POLICY_RULE_OWN_VALIDATION_FAILED;
		}
		case "string":
			if (typeof rule.default !== "string") return PROFILE_POLICY_RULE_TYPE_MISMATCH;

			return rule.default.length <= PLUGIN_PROFILE_POLICY_RULE_MAX_STRING_LENGTH ? null : PROFILE_POLICY_RULE_OWN_VALIDATION_FAILED;
		case "enum":
			if (typeof rule.default !== "string" || !rule.options?.length) return PROFILE_POLICY_RULE_TYPE_MISMATCH;

			return rule.options.includes(rule.default) ? null : PROFILE_POLICY_RULE_OWN_VALIDATION_FAILED;
		case "string_array": {
			if (!Array.isArray(rule.default)) return PROFILE_POLICY_RULE_TYPE_MISMATCH;
			const valid =
				rule.default.length <= PLUGIN_PROFILE_POLICY_RULE_MAX_ARRAY_ITEMS &&
				rule.default.every(
					(item: unknown) =>
						typeof item === "string" && item.trim().length > 0 && item.trim().length <= PLUGIN_PROFILE_POLICY_RULE_MAX_STRING_LENGTH,
				);

			return valid ? null : PROFILE_POLICY_RULE_OWN_VALIDATION_FAILED;
		}
		default:
			return PROFILE_POLICY_RULE_TYPE_MISMATCH;
	}
}

/** The cron-expression check (five fields, each in range); `null` means the expression is valid. */
export function validateCronExpression(expression: string): PluginValidationMessage {
	const fields = expression.trim().split(CRON_FIELD_SEPARATOR);
	if (fields.length !== 5) return invalid(`Invalid cron expression: ${expression}`);

	for (const [index, field] of fields.entries()) {
		const range = CRON_RANGES[index];
		if (!(range && isCronFieldValid(field, range[0], range[1]))) return invalid(`Invalid cron expression: ${expression}`);
	}

	return null;
}
