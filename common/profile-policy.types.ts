import { PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH, PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH } from "./plugin-runtime-limits";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/** `content.allowedRatings`, `plugin.my-plugin.maxDailyMinutes`: lower-case segments joined by dots. */
export const PROFILE_POLICY_RULE_KEY_PATTERN = "^[a-z][a-zA-Z0-9-]*(\\.[a-zA-Z0-9-]+)+$";

/**
 * Rule keys core reads, in definition order. This is the SDK home of the core
 * vocabulary: the server registry defines rules under these keys and clients
 * branch on them, so a rename must touch this one list to fail compilation in
 * every consumer instead of silently disabling a client hint. A plugin never
 * uses these names.
 */
export const CORE_POLICY_RULE_KEYS = {
	restrictRatings: "content.restrictRatings",
	allowedRatings: "content.allowedRatings",
	includeUnrated: "content.includeUnrated",
	blockPlayback: "playback.block",
	blockDownloads: "downloads.block",
	blockProfileCreation: "profiles.blockCreation",
	lockSwitching: "profiles.lockSwitching",
} as const;

export type CorePolicyRuleKey = (typeof CORE_POLICY_RULE_KEYS)[keyof typeof CORE_POLICY_RULE_KEYS];

export const ProfilePolicyRuleValueSchema = t.Union([t.Boolean(), t.Number(), t.String(), t.Array(t.String())], {
	$id: "ProfilePolicyRuleValue",
});

export type ProfilePolicyRuleValue = typeof ProfilePolicyRuleValueSchema.static;

/** Rule values by key. Stored policies hold only the rules they change; everything else is the rule's default. */
export const ProfilePolicyRulesSchema = t.Record(t.String({ pattern: PROFILE_POLICY_RULE_KEY_PATTERN }), ProfilePolicyRuleValueSchema, {
	$id: "ProfilePolicyRules",
});

export type ProfilePolicyRules = typeof ProfilePolicyRulesSchema.static;

/**
 * A rule a policy can set, defined by core or by an enabled plugin. Clients
 * render the policy editor from these, so a new rule needs no client release.
 */
export const ProfilePolicyRuleDefinitionSchema = t.Object(
	{
		key: t.String(),
		type: t.Union([t.Literal("boolean"), t.Literal("number"), t.Literal("string"), t.Literal("enum"), t.Literal("string_array")]),
		default: ProfilePolicyRuleValueSchema,
		/** Allowed values of an `enum` rule, or suggested values of a `string_array` rule. */
		options: t.Optional(t.Array(t.String())),
		min: t.Optional(t.Number()),
		max: t.Optional(t.Number()),
		unit: t.Optional(t.String()),
		/** `core`, or the id of the plugin that defined the rule. */
		source: t.String(),
		/** Display text a plugin supplies; clients translate core rules by `key` and fall back to these, then to the key. */
		label: t.Optional(t.String({ maxLength: PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH })),
		description: t.Optional(t.String({ maxLength: PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH })),
		/** Another boolean rule that must be on for this one to matter (`content.allowedRatings` needs `content.restrictRatings`). */
		dependsOn: t.Optional(t.String()),
	},
	{ $id: "ProfilePolicyRuleDefinition" },
);

export type ProfilePolicyRuleDefinition = typeof ProfilePolicyRuleDefinitionSchema.static;

export const ProfilePolicyRuleDefinitionListSchema = t.Array(ProfilePolicyRuleDefinitionSchema, { $id: "ProfilePolicyRuleDefinitionList" });

export const ProfilePolicySchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		description: t.Nullable(t.String()),
		/** Only the rules this policy changes from their defaults. */
		rules: ProfilePolicyRulesSchema,
		/** Profiles that use this policy now. */
		profileCount: t.Integer({ minimum: 0 }),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "ProfilePolicy" },
);

export type ProfilePolicy = typeof ProfilePolicySchema.static;

export const ProfilePolicyListSchema = t.Array(ProfilePolicySchema, { $id: "ProfilePolicyList" });

export const CreateProfilePolicySchema = t.Object(
	{
		name: t.String({ minLength: 1, maxLength: 60 }),
		description: t.Optional(t.Nullable(t.String({ maxLength: 500 }))),
		rules: t.Optional(ProfilePolicyRulesSchema),
	},
	{ $id: "CreateProfilePolicy" },
);

export type CreateProfilePolicy = typeof CreateProfilePolicySchema.static;

/**
 * Omitted fields stay as they are. `rules` is a patch: a listed key takes the
 * value, a key set to `null` returns to its default, other keys are kept.
 */
export const UpdateProfilePolicySchema = t.Object(
	{
		name: t.Optional(t.String({ minLength: 1, maxLength: 60 })),
		description: t.Optional(t.Nullable(t.String({ maxLength: 500 }))),
		rules: t.Optional(t.Record(t.String({ pattern: PROFILE_POLICY_RULE_KEY_PATTERN }), t.Nullable(ProfilePolicyRuleValueSchema))),
	},
	{ $id: "UpdateProfilePolicy" },
);

export type UpdateProfilePolicy = typeof UpdateProfilePolicySchema.static;

/** The rules a profile runs under right now, every defined rule filled in; `id` and `name` are null for an unrestricted profile. */
export const EffectiveProfilePolicySchema = t.Object(
	{
		id: t.Nullable(t.String()),
		name: t.Nullable(t.String()),
		rules: ProfilePolicyRulesSchema,
	},
	{ $id: "EffectiveProfilePolicy" },
);

export type EffectiveProfilePolicy = typeof EffectiveProfilePolicySchema.static;
export const ContentRatingCatalogRatingsItemSchema = t.Object(
	{ value: t.String(), titleCount: t.Integer({ minimum: 0 }) },
	{ $id: "ContentRatingCatalogRatingsItem" },
);

export type ContentRatingCatalogRatingsItem = typeof ContentRatingCatalogRatingsItemSchema.static;

export const ContentRatingCatalogScalesItemSchema = t.Object(
	{
		id: t.String(),
		/** Ordered from the youngest audience to the oldest. */
		values: t.Array(t.String()),
	},
	{ $id: "ContentRatingCatalogScalesItem" },
);

export type ContentRatingCatalogScalesItem = typeof ContentRatingCatalogScalesItemSchema.static;

/**
 * Ratings a policy editor can offer: every rating stored in the catalog with its
 * title count, and the rating scales the server knows how to order, so a client
 * can build "up to PG-13" without hard-coding a scale.
 */
export const ContentRatingCatalogSchema = t.Object(
	{
		ratings: t.Array(ContentRatingCatalogRatingsItemSchema),
		scales: t.Array(ContentRatingCatalogScalesItemSchema),
	},
	{ $id: "ContentRatingCatalog" },
);

export type ContentRatingCatalog = typeof ContentRatingCatalogSchema.static;

/** Built-in starting points an administrator can create a policy from; they are suggestions, never enforced. */
export const ProfilePolicyTemplateSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		rules: ProfilePolicyRulesSchema,
	},
	{ $id: "ProfilePolicyTemplate" },
);

export type ProfilePolicyTemplate = typeof ProfilePolicyTemplateSchema.static;

export const ProfilePolicyTemplateListSchema = t.Array(ProfilePolicyTemplateSchema, { $id: "ProfilePolicyTemplateList" });
