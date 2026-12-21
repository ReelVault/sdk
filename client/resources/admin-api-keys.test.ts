import { describe, expect, test } from "bun:test";

import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin API key methods without a pin yet (`update`
 * and `rotateApiKey` are pinned in `feature-contracts.test.ts`): a recording
 * fetcher makes method, URL and body the observable result, so a route
 * regression fails here instead of at a consumer.
 */

describe("admin API keys", () => {
	test("the API keys are read from their route", async () => {
		const { client, sent } = recordingClient([{ id: "key-1", name: "CI" }]);

		const keys = await client.admin.apiKeys.list();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/api-keys`, body: undefined }]);
		expect(keys[0]?.id).toBe("key-1");
	});

	test("an API key is created with the create body verbatim", async () => {
		const { client, sent } = recordingClient({ id: "key-1", key: "rv-secret" });

		const created = await client.admin.apiKeys.create({ name: "CI", scope: "read_only", expiresAtDays: 30 });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/api-keys`, body: { name: "CI", scope: "read_only", expiresAtDays: 30 } },
		]);
		expect(created.key).toBe("rv-secret");
	});

	test("an API key is revoked through its encoded route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.apiKeys.delete("key/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/api-keys/key%2F1`, body: undefined }]);
	});
});
