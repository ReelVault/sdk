import { describe, expect, test } from "bun:test";

import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";
import { ReelVaultValidationError } from "../core/errors";
import { pluginUiAssetUrl } from "./plugins";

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

describe("plugin UI asset URLs", () => {
	test("the pure helper builds the versioned path with the plugin id as one segment", () => {
		expect(pluginUiAssetUrl("p-1", "dist/app.min.js")).toBe("/v1/plugins/ui/p-1/dist/app.min.js");
		expect(pluginUiAssetUrl("org.example/app", "dist/index.js")).toBe("/v1/plugins/ui/org.example%2Fapp/dist/index.js");
		// A leading slash names the same bundle-relative asset.
		expect(pluginUiAssetUrl("p-1", "/dist/app.js")).toBe("/v1/plugins/ui/p-1/dist/app.js");
	});

	test("dots inside a segment pass the guard, exact dot segments refuse", async () => {
		expect(pluginUiAssetUrl("p-1", "a..b")).toBe("/v1/plugins/ui/p-1/a..b");
		expect(pluginUiAssetUrl("p-1", "dist/app..min.js")).toBe("/v1/plugins/ui/p-1/dist/app..min.js");

		for (const path of [".", "..", "./app.js", "a/../b", "a/./b"]) {
			expect(() => pluginUiAssetUrl("p-1", path)).toThrow(ReelVaultValidationError);
		}

		const { client, sent } = recordingClient();
		await client.plugins.call("p-1", "a..b");
		await expect(client.plugins.call("p-1", "..")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/ext/p-1/a..b`, body: undefined }]);
	});

	test("the pure helper refuses paths that escape the plugin namespace", () => {
		for (const path of [
			"",
			"/",
			"../config.json",
			"%2e%2e/config.json",
			".%2e/config.json",
			"%2e./config.json",
			"a%2fb",
			"%2f..",
			"dist%5csecret.js",
			"a\\b",
			"//evil.test/x.js",
			"https://evil.test/x.js",
			"a?b=1",
			"a#fragment",
			"a\tb",
			".\t./x",
			"%2e%09%2e/x",
			"a%00b",
			"\uD800",
		]) {
			expect(() => pluginUiAssetUrl("p-1", path)).toThrow(ReelVaultValidationError);
		}
		for (const pluginId of ["", ".", "..", "%2e%2e", "\uD800"]) {
			expect(() => pluginUiAssetUrl(pluginId, "app.js")).toThrow(ReelVaultValidationError);
		}
	});

	test("getUiAssetUrl builds the absolute URL and refuses synchronously naming the attempt", () => {
		const { client } = recordingClient();

		expect(client.plugins.getUiAssetUrl("p-1", "dist/app.min.js")).toBe(`${BASE_URL}/plugins/ui/p-1/dist/app.min.js`);

		let failure: unknown;
		try {
			client.plugins.getUiAssetUrl("p-1", "../app.js");
		} catch (error) {
			failure = error;
		}
		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		if (failure instanceof ReelVaultValidationError) {
			expect(failure.method).toBe("GET");
			expect(failure.url).toBe(`${BASE_URL}/plugins/ui/p-1/../app.js`);
		}
	});
});
