import { describe, expect, expectTypeOf, test } from "bun:test";

import type { PluginGrantView } from "../../common/plugin-grants";
import type { PluginConfigDetails, PluginContributionsView } from "../../common/plugins";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin plugin methods without a pin yet (`getContributions`
 * and the UI settings in `feature-contracts.test.ts`; the grant methods in
 * `admin-plugin-grants.test.ts`; the operation stats in `admin-plugin-operations.test.ts`;
 * the XHR archive install in `admin-upload.test.ts`): a recording fetcher makes method,
 * URL, query and body the observable result.
 */

describe("admin plugin config and lifecycle", () => {
	test("a plugin config is read and replaced on its encoded route with the body verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.getConfig("p/1");
		await client.admin.plugins.updateConfig("p/1", { apiKey: "secret", retries: 3 });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/plugins/p%2F1/config`, body: undefined },
			{ method: "PUT", url: `${BASE_URL}/admin/plugins/p%2F1/config`, body: { apiKey: "secret", retries: 3 } },
		]);
	});

	test("a plugin is pinned, enabled and disabled through PATCH bodies on its route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.updatePinned("p/1", true);
		await client.admin.plugins.enable("p/1");
		await client.admin.plugins.disable("p/1");

		expect(sent).toEqual([
			{ method: "PATCH", url: `${BASE_URL}/admin/plugins/p%2F1`, body: { pinned: true } },
			{ method: "PATCH", url: `${BASE_URL}/admin/plugins/p%2F1`, body: { enabled: true } },
			{ method: "PATCH", url: `${BASE_URL}/admin/plugins/p%2F1`, body: { enabled: false } },
		]);
	});

	test("plugins are listed, one is reloaded and every plugin is reloaded", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.list();
		await client.admin.plugins.reload("p/1");
		await client.admin.plugins.bulkReload();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/plugins`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/plugins/p%2F1/reload`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/plugins/bulk-reload`, body: undefined },
		]);
	});

	test("get asks for include fragments only and keeps them in the type", async () => {
		const { client, sent } = recordingClient({ id: "p-1", contributions: {}, config: {}, grant: {} });

		const result = await client.admin.plugins.get("p/1", { include: ["contributions", "config", "grant"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/plugins/p%2F1");
		expect(url.searchParams.getAll("include")).toEqual(["contributions", "config", "grant"]);
		expect(url.searchParams.has("fields")).toBe(false);
		expectTypeOf(result.contributions).toEqualTypeOf<PluginContributionsView | undefined>();
		expectTypeOf(result.config).toEqualTypeOf<PluginConfigDetails | undefined>();
		expectTypeOf(result.grant).toEqualTypeOf<PluginGrantView | undefined>();
	});
});

describe("admin plugin repositories and catalog", () => {
	test("plugin repositories are listed, created, updated, refreshed and deleted on their routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.listRepositories();
		await client.admin.plugins.createRepository({ name: "Community", url: "https://plugins.example.test/index.json" });
		await client.admin.plugins.updateRepository("repo/1", { enabled: false, token: null });
		await client.admin.plugins.refreshRepository("repo/1");
		await client.admin.plugins.deleteRepository("repo/1");

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/plugin-repositories`, body: undefined },
			{
				method: "POST",
				url: `${BASE_URL}/admin/plugin-repositories`,
				body: { name: "Community", url: "https://plugins.example.test/index.json" },
			},
			{ method: "PATCH", url: `${BASE_URL}/admin/plugin-repositories/repo%2F1`, body: { enabled: false, token: null } },
			{ method: "POST", url: `${BASE_URL}/admin/plugin-repositories/repo%2F1/refresh`, body: undefined },
			{ method: "DELETE", url: `${BASE_URL}/admin/plugin-repositories/repo%2F1`, body: undefined },
		]);
	});

	test("the plugin catalog is read and a catalog plugin is installed with the body verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.getCatalog();
		await client.admin.plugins.installFromCatalog({ repositoryId: "repo-1", pluginId: "org.example.search", version: "1.2.0" });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/plugin-catalog`, body: undefined },
			{
				method: "POST",
				url: `${BASE_URL}/admin/plugins`,
				body: { repositoryId: "repo-1", pluginId: "org.example.search", version: "1.2.0" },
			},
		]);
	});

	test("an archive validation and a fetch upload post form data to their upload routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.validatePluginArchive(new File(["zip"], "plugin.zip"));
		await client.admin.plugins.installUpload(new Blob(["zip"]));

		expect(sent).toHaveLength(2);
		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/admin/plugins/uploads/validate`);
		const validateBody = sent[0]?.body;
		expect(validateBody).toBeInstanceOf(FormData);
		expect((validateBody as FormData).has("file")).toBe(true);
		expect(sent[1]?.method).toBe("POST");
		expect(sent[1]?.url).toBe(`${BASE_URL}/admin/plugins/uploads`);
		const uploadBody = sent[1]?.body;
		expect(uploadBody).toBeInstanceOf(FormData);
		expect((uploadBody as FormData).has("file")).toBe(true);
	});

	test("a plugin uninstall deletes its route with the options as body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.uninstall("p/1");
		await client.admin.plugins.uninstall("p/1", { dryRun: true });

		expect(sent).toEqual([
			{ method: "DELETE", url: `${BASE_URL}/admin/plugins/p%2F1`, body: {} },
			{ method: "DELETE", url: `${BASE_URL}/admin/plugins/p%2F1`, body: { dryRun: true } },
		]);
	});
});
