import { describe, expect, test } from "bun:test";

import { ReelVaultClient, ReelVaultValidationError } from "../index";

// The WebSocket URL is the handshake that carries the resync cursor. A wrong
// scheme, path or query key silently disables replay for every reconnecting client.
const client = new ReelVaultClient({
	baseUrl: "https://reelvault.test",
	fetcher: () => Promise.resolve(Response.json({})),
});

describe("events WebSocket URL", () => {
	test("turns the HTTP origin into a ws URL on the events path and always negotiates compact frames", () => {
		expect(client.events.getWebSocketUrl()).toBe("wss://reelvault.test/v1/events/ws?compact=1");
	});

	test("carries the profile, last sequence and scope claim as query parameters", () => {
		expect(client.events.getWebSocketUrl({ profileId: "profile-7", since: 42, scope: "profile:profile-7" })).toBe(
			"wss://reelvault.test/v1/events/ws?profileId=profile-7&since=42&scope=profile%3Aprofile-7&compact=1",
		);
	});

	test("refuses a non-finite sequence instead of sending since=NaN", () => {
		for (const since of [Number.NaN, Number.POSITIVE_INFINITY]) {
			let failure: unknown;
			try {
				client.events.getWebSocketUrl({ since });
			} catch (error) {
				failure = error;
			}
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "since" }]);
				expect(failure.url).toBe("wss://reelvault.test/v1/events/ws");
			}
		}
	});

	test("omits an absent sequence but keeps the scope for a fresh connection", () => {
		expect(client.events.getWebSocketUrl({ profileId: "profile-7", scope: "profile:profile-7" })).toBe(
			"wss://reelvault.test/v1/events/ws?profileId=profile-7&scope=profile%3Aprofile-7&compact=1",
		);
	});
});
