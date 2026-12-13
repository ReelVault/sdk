import type { EffectiveProfilePolicy, ProfilePolicyRuleDefinition } from "../common/profile-policy.types";

/**
 * A rule a plugin adds to profile policies. `key` is local to the plugin: the
 * host stores it as `plugin.<pluginId>.<key>`, so two plugins never collide and
 * a plugin can never change a core rule.
 */
export interface PluginPolicyRuleInput {
	key: string;
	type: ProfilePolicyRuleDefinition["type"];
	default: ProfilePolicyRuleDefinition["default"];
	options?: readonly string[] | undefined;
	min?: number | undefined;
	max?: number | undefined;
	unit?: string | undefined;
	/** A boolean rule (full key) that must be on for this rule to matter. */
	dependsOn?: string | undefined;
	/** Shown in the policy editor in place of the key; plain text, up to 120 characters. */
	label?: string | undefined;
	/** One or two sentences under the label; up to 500 characters. */
	description?: string | undefined;
}

/**
 * Capability `profilePolicy`: administrators set the plugin's rules in the same
 * policy editor as core rules, and the plugin reads the effective values for the
 * profile it is acting for (an access policy, a playback authorizer, a job).
 */
export interface PluginProfilePolicies {
	/** Returns the full stored key. Rules disappear from the editor while the plugin is disabled; stored values are kept. */
	defineRule(rule: PluginPolicyRuleInput): string;
	/** Every rule, core and plugin, with its effective value for the profile; unrestricted for an unknown profile. */
	getForProfile(profileId: string): Promise<EffectiveProfilePolicy>;
}
