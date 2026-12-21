import { describe, expect, test } from "bun:test";

import type { IsAssignable } from "../tests/helpers/is-assignable";
import { CORE_POLICY_RULE_KEYS, type CorePolicyRuleKey, PROFILE_POLICY_RULE_KEY_PATTERN } from "./profile-policy.types";

/**
 * Type probes are checked by `bun run check-types`. The runtime block pins the
 * exact core keys the server registry defines (`profile-policy-rules.config.ts`
 * in the server) and that clients render by key, in definition order.
 */
const _corePolicyKeyProbes: [
	IsAssignable<"content.restrictRatings", CorePolicyRuleKey>,
	IsAssignable<"profiles.lockSwitching", CorePolicyRuleKey>,
	IsAssignable<"content.notACoreRule", CorePolicyRuleKey>,
	IsAssignable<CorePolicyRuleKey, string>,
] = [true, true, false, true];

describe("core profile policy rule keys", () => {
	test("the keys and their order are the server core rule vocabulary", () => {
		expect(CORE_POLICY_RULE_KEYS).toEqual({
			restrictRatings: "content.restrictRatings",
			allowedRatings: "content.allowedRatings",
			includeUnrated: "content.includeUnrated",
			blockPlayback: "playback.block",
			blockDownloads: "downloads.block",
			blockProfileCreation: "profiles.blockCreation",
			lockSwitching: "profiles.lockSwitching",
		});
		expect(Object.values(CORE_POLICY_RULE_KEYS)).toEqual([
			"content.restrictRatings",
			"content.allowedRatings",
			"content.includeUnrated",
			"playback.block",
			"downloads.block",
			"profiles.blockCreation",
			"profiles.lockSwitching",
		]);
	});

	test("every core key matches the rule key pattern a stored policy accepts", () => {
		const pattern = new RegExp(PROFILE_POLICY_RULE_KEY_PATTERN);
		for (const key of Object.values(CORE_POLICY_RULE_KEYS)) expect(pattern.test(key)).toBe(true);
	});
});
