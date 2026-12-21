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
