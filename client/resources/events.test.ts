import { describe, expect, test } from "bun:test";
import { ReelVaultClient } from "../index";

// The WebSocket URL is the handshake that carries the resync cursor. A wrong
// scheme, path or query key silently disables replay for every reconnecting client.
const client = new ReelVaultClient({
	baseUrl: "https://reelvault.test",
	fetcher: () => Promise.resolve(Response.json({})),
});

describe("events WebSocket URL", () => {
	test("turns the HTTP origin into a ws URL on the events path", () => {
		expect(client.events.getWebSocketUrl()).toBe("wss://reelvault.test/v1/events/ws");
	});

	test("carries the profile, last sequence and scope claim as query parameters", () => {
		expect(client.events.getWebSocketUrl({ profileId: "profile-7", since: 42, scope: "profile:profile-7" })).toBe(
			"wss://reelvault.test/v1/events/ws?profileId=profile-7&since=42&scope=profile%3Aprofile-7",
		);
	});

	test("negotiates compact frames only when the client opts in", () => {
		expect(client.events.getWebSocketUrl({ compact: true })).toBe("wss://reelvault.test/v1/events/ws?compact=1");
		expect(client.events.getWebSocketUrl({ compact: false })).toBe("wss://reelvault.test/v1/events/ws");
	});

	test("keeps the resync cursor and scope when compact mode is negotiated", () => {
		expect(client.events.getWebSocketUrl({ profileId: "profile-7", since: 42, scope: "profile:profile-7", compact: true })).toBe(
			"wss://reelvault.test/v1/events/ws?profileId=profile-7&since=42&scope=profile%3Aprofile-7&compact=1",
		);
	});

	test("omits an absent sequence but keeps the scope for a fresh connection", () => {
		expect(client.events.getWebSocketUrl({ profileId: "profile-7", scope: "profile:profile-7" })).toBe(
			"wss://reelvault.test/v1/events/ws?profileId=profile-7&scope=profile%3Aprofile-7",
		);
	});
});
