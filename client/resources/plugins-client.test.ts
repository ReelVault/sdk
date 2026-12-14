import { describe, expect, test } from "bun:test";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pin for `plugins.list`, the one plugin client method without a pin
 * yet (`call`, `dispatch`, `callRaw`, `getUiManifest` and `getUiAsset` are
 * pinned in resource-routes.contracts.test.ts).
 */
describe("plugin list client", () => {
	test("list reads the plugins route without a body", async () => {
		const { client, sent } = recordingClient([{ id: "org.example.plugin" }]);

		const result = await client.plugins.list();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/plugins`, body: undefined }]);
		expect(result[0]?.id).toBe("org.example.plugin");
	});
});
