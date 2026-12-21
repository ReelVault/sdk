import { describe, expect, test } from "bun:test";

import { ReelVaultClient } from "./app-client";

describe("ReelVaultClient access token", () => {
	test("setAccessToken stores the token for every resource and undefined clears it", () => {
		const client = new ReelVaultClient({ baseUrl: "http://reelvault.test" });

		expect(client.getAccessToken()).toBeUndefined();

		client.setAccessToken("token-1");
		expect(client.getAccessToken()).toBe("token-1");

		client.setAccessToken(undefined);
		expect(client.getAccessToken()).toBeUndefined();
	});
});
