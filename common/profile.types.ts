import { SortQuerySchema } from "@sdk/common/contract/sorting";
import type { FieldsQuery, SelectFields } from "./contract/fields";
import { type ProfilePreferences, ProfilePreferencesSchema } from "./profile-preferences.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const ProfileSchema = EntitySchema(
	t.Object({
		id: t.String(),
		userId: t.String(),
		name: t.String(),
		avatarUrl: t.Nullable(t.String()),
		pin: t.Nullable(t.String()),
		/** The profile policy that restricts this profile; `null` means unrestricted. */
		policyId: t.Optional(t.Nullable(t.String())),
	}),
	"Profile",
);

export type Profile = typeof ProfileSchema.static;

/** A profile as the API returns it: the PIN is never sent, `hasPin` tells a client a switch will ask for one. */
export const ProfileWithPinSchema = t.Composite([ProfileSchema, t.Object({ hasPin: t.Boolean() })], { $id: "ProfileWithPin" });

export type ProfileWithPin = typeof ProfileWithPinSchema.static;

/** The `include` values `GET /me/profiles/:id` accepts; every fragment is off by default. */
export type ProfileInclude = "preferences";

/** Query of `GET /me/profiles/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type ProfileByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: ProfileInclude[] | undefined };

/**
 * `GET /me/profiles/:id` response: the frozen core row always, and its
 * preferences — exactly as the preferences route returns them — only when
 * `include=preferences` was requested.
 */
export const ProfileByIdResponseSchema = t.Composite(
	[ProfileWithPinSchema, t.Object({ preferences: t.Optional(ProfilePreferencesSchema) })],
	{ $id: "ProfileByIdResponse" },
);

/**
 * The by-id response under a field projection: `fields` projects only the core
 * profile row while the `preferences` fragment rides in full (at the default
 * `F = string` this is the schema's static type).
 */
export type ProfileByIdResponse<F extends string = string> = SelectFields<ProfileWithPin, F> & {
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

/** A profile PIN, wherever it is set or entered: the switch accepts no other length. */
export const ProfilePinSchema = t.String({ minLength: 4, maxLength: 8, $id: "ProfilePin" });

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

export const SwitchProfileSchema = t.Object(
	{
		profileId: t.String(),
		pin: t.Optional(ProfilePinSchema),
	},
	{ $id: "SwitchProfile" },
);

export type SwitchProfile = typeof SwitchProfileSchema.static;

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
