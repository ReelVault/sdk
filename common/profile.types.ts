import { SortQuerySchema } from "@sdk/common/contract/sorting";
import type { FieldsQuery, SelectFields } from "./contract/fields";
import { type ProfilePreferences, ProfilePreferencesSchema } from "./profile-preferences.types";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/**
 * The profile core a client needs to draw a profile row and decide whether a
 * switch asks for a PIN. The PIN itself exists only in the write bodies
 * (`CreateProfile`, `UpdateProfile`, `SwitchProfile`); `hasPin` is its public
 * stand-in, and `policyId` names the restricting policy without its rules.
 */
export const ProfileSchema = t.Object(
	{
		id: t.String(),
		userId: t.String(),
		name: t.String(),
		avatarUrl: t.Nullable(t.String()),
		hasPin: t.Boolean(),
		/** The profile policy that restricts this profile; `null` means unrestricted. */
		policyId: t.Optional(t.Nullable(t.String())),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Profile" },
);

export type Profile = typeof ProfileSchema.static;

/** The `include` values `GET /me/profiles/:id` accepts; every fragment is off by default. */
export const PROFILE_INCLUDES = ["preferences"] as const;

export type ProfileInclude = (typeof PROFILE_INCLUDES)[number];

/** Query of `GET /me/profiles/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type ProfileByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: ProfileInclude[] | undefined };

/**
 * `GET /me/profiles/:id` response: the frozen core row always, and its
 * preferences — exactly as the preferences route returns them — only when
 * `include=preferences` was requested.
 */
export const ProfileByIdResponseSchema = t.Composite([ProfileSchema, t.Object({ preferences: t.Optional(ProfilePreferencesSchema) })], {
	$id: "ProfileByIdResponse",
});

/**
 * The by-id response under a field projection: `fields` projects only the core
 * profile row while the `preferences` fragment rides in full (at the default
 * `F = string` this is the schema's static type).
 */
export type ProfileByIdResponse<F extends string = string> = SelectFields<Profile, F> & {
	preferences?: ProfilePreferences | undefined;
};

/** `POST /profiles/:id/preferences/copy` — the profile takes over another profile's preference overrides. */
export const CopyProfilePreferencesSchema = t.Object(
	{
		sourceProfileId: t.String({ minLength: 1 }),
	},
	{ $id: "CopyProfilePreferences" },
);

export type CopyProfilePreferences = typeof CopyProfilePreferencesSchema.static;

/**
 * A profile PIN being set: 4-8 digits. Every client enters digits only, so a
 * PIN outside this rule cannot be created or changed. The minimum stays 4
 * digits (not raised to 6); the server allows 10 wrong attempts per 15-minute
 * window.
 */
export const ProfilePinSchema = t.String({ minLength: 4, maxLength: 8, pattern: "^[0-9]{4,8}$", $id: "ProfilePin" });

export const CreateProfileSchema = t.Object(
	{
		/** Copies this profile's preference overrides from another profile of the same account, when given. */
		copyPreferencesFromProfileId: t.Optional(t.String({ minLength: 1 })),
		name: t.String({ minLength: 1 }),
		pin: t.Optional(t.Union([ProfilePinSchema, t.Undefined()])),
		avatarUrl: t.Optional(t.Union([t.String(), t.Undefined()])),
		/** The profile policy that restricts this profile; `null` means unrestricted. */
		policyId: t.Optional(t.Nullable(t.String())),
	},
	{ $id: "CreateProfile" },
);

export type CreateProfile = typeof CreateProfileSchema.static;

/** Omitted fields stay as they are; `null` removes the PIN or the avatar. */
export const UpdateProfileSchema = t.Object(
	{
		name: t.Optional(t.String({ minLength: 1 })),
		pin: t.Optional(t.Union([ProfilePinSchema, t.Null()])),
		avatarUrl: t.Optional(t.Union([t.String(), t.Null()])),
		/** The profile policy that restricts this profile; `null` means unrestricted. */
		policyId: t.Optional(t.Nullable(t.String())),
	},
	{ $id: "UpdateProfile" },
);

export type UpdateProfile = typeof UpdateProfileSchema.static;

/**
 * `PATCH /me/sessions/current`. The PIN here is only compared with the stored
 * hash, never stored again, so it keeps accepting any 4-8 character string:
 * profiles created before the digit-only rule (through the raw API, or the admin
 * form, which never restricted the characters) can still hold a letter PIN, and
 * a strict rule here would lock their owners out instead of answering
 * `profile.pin_invalid`. Setting or changing a PIN uses `ProfilePinSchema`.
 */
export const SwitchProfileSchema = t.Object(
	{
		profileId: t.String(),
		pin: t.Optional(t.String({ minLength: 4, maxLength: 8 })),
	},
	{ $id: "SwitchProfile" },
);

export type SwitchProfile = typeof SwitchProfileSchema.static;

/** Length bounds of a PIN when setting or changing it, from `ProfilePinSchema`: 4-8 ASCII digits. */
export const PROFILE_PIN_MIN_LENGTH = ProfilePinSchema.minLength ?? 4;
export const PROFILE_PIN_MAX_LENGTH = ProfilePinSchema.maxLength ?? 8;

/** Length bounds of a PIN when unlocking a profile, from `SwitchProfileSchema`: 4-8 arbitrary characters. */
export const PROFILE_UNLOCK_PIN_MIN_LENGTH = SwitchProfileSchema.properties.pin.minLength ?? 4;
export const PROFILE_UNLOCK_PIN_MAX_LENGTH = SwitchProfileSchema.properties.pin.maxLength ?? 8;

const PROFILE_PIN_PATTERN = new RegExp(ProfilePinSchema.pattern ?? "^[0-9]{4,8}$");

/**
 * True when a PIN can be set or changed: 4-8 ASCII digits, matching
 * `ProfilePinSchema`. The PIN is optional in profile forms, but an empty
 * string is not a valid PIN; callers handle "no PIN" separately.
 */
export function isValidProfilePin(pin: string): boolean {
	return PROFILE_PIN_PATTERN.test(pin);
}

/**
 * True when a PIN can unlock a profile: 4-8 characters of any kind, matching
 * `SwitchProfileSchema`. Profiles created before the digit-only rule can hold
 * a letter PIN, so unlocking must not apply the digit rule.
 */
export function isValidProfileUnlockPin(pin: string): boolean {
	return pin.length >= PROFILE_UNLOCK_PIN_MIN_LENGTH && pin.length <= PROFILE_UNLOCK_PIN_MAX_LENGTH;
}

export const ProfileFiltersSchema = t.Object(
	{
		userId: t.Optional(t.String()),
		name: t.Optional(t.String()),
	},
	{ $id: "ProfileFilters" },
);

export type ProfileFilters = typeof ProfileFiltersSchema.static;

export const ProfileSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("name"), t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "ProfileSorting" },
);

export type ProfileSorting = typeof ProfileSortingSchema.static;
