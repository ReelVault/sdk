import { describe, expect, test } from "bun:test";

import { computePluginJobRetryDelay, PLUGIN_BACKOFF_TYPE_SET, PLUGIN_BACKOFF_TYPES, type PluginJobBackoff } from "./jobs";

describe("plugin job backoff vocabulary", () => {
	test("exposes exactly the fixed and exponential backoff types", () => {
		expect(PLUGIN_BACKOFF_TYPES).toEqual(["fixed", "exponential"]);
		expect([...PLUGIN_BACKOFF_TYPE_SET]).toEqual(["fixed", "exponential"]);
		expect(PLUGIN_BACKOFF_TYPE_SET.has("linear")).toBe(false);
		expect(PLUGIN_BACKOFF_TYPE_SET.has("random")).toBe(false);
	});

	test("a backoff declaration carries its type and base delay", () => {
		const backoff: PluginJobBackoff = { type: "exponential", delayMs: 1000 };

		expect(backoff.type).toBe("exponential");
		expect(backoff.delayMs).toBe(1000);
	});
});

describe("computePluginJobRetryDelay", () => {
	// The server worker's retry-delay table (`worker-policy.utils.test.ts`):
	// fixed waits the base delay, exponential doubles it per attempt, both
	// stop at the one-day ceiling, and a zero base stays zero.
	test.each([
		{ label: "fixed backoff", attempts: 3, backoffType: "fixed", delay: 1000, expected: 1000 },
		{ label: "fixed backoff ignores a zero attempt count", attempts: 0, backoffType: "fixed", delay: 500, expected: 500 },
		{ label: "fixed backoff ignores a high attempt count", attempts: 10, backoffType: "fixed", delay: 500, expected: 500 },
		{ label: "fixed backoff is capped at one day", attempts: 1, backoffType: "fixed", delay: 90_000_000, expected: 86_400_000 },
		{ label: "exponential backoff on the first attempt", attempts: 1, backoffType: "exponential", delay: 1000, expected: 1000 },
		{ label: "exponential backoff doubles per attempt", attempts: 3, backoffType: "exponential", delay: 1000, expected: 4000 },
		{ label: "exponential backoff at attempt five", attempts: 5, backoffType: "exponential", delay: 1000, expected: 16000 },
		{ label: "exponential backoff at attempt ten", attempts: 10, backoffType: "exponential", delay: 1000, expected: 512000 },
		{ label: "exponential backoff is capped at one day", attempts: 100, backoffType: "exponential", delay: 1000, expected: 86_400_000 },
		{
			label: "exponential backoff below the first attempt waits the base delay",
			attempts: 0,
			backoffType: "exponential",
			delay: 1000,
			expected: 1000,
		},
		{
			label: "exponential backoff at a negative attempt waits the base delay",
			attempts: -3,
			backoffType: "exponential",
			delay: 1000,
			expected: 1000,
		},
		{ label: "zero base delay stays zero for fixed backoff", attempts: 1, backoffType: "fixed", delay: 0, expected: 0 },
		{ label: "zero base delay stays zero for exponential backoff", attempts: 5, backoffType: "exponential", delay: 0, expected: 0 },
	] as const)("$label", ({ attempts, backoffType, delay, expected }) => {
		expect(computePluginJobRetryDelay({ attempts, backoffType, backoffDelayMs: delay })).toBe(expected);
	});
});
