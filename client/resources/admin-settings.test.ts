import { describe, expect, expectTypeOf, test } from "bun:test";

import type { MaintenanceConfirmBody } from "../../common/admin-maintenance";
import type { ImportSystemSettings, ResetSystemSettings } from "../../common/settings";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin settings methods without a pin yet (`exportSystemSettings`
 * and the import in `feature-contracts.test.ts`; `cancelUpdate`, `listUpdateHistory`,
 * `previewInstallAll` and `installAll` in `resource-routes.contracts.test.ts`; the provider
 * configurations and `getResources` in `contracts.test.ts`; `updateAnnouncement`
 * in `resource-routes.contracts.test.ts`): a recording fetcher makes method, URL, query and body
 * the observable result, so a route regression fails here instead of at a consumer.
 */

const importFile = {
	format: "reelvault.settings" as const,
	formatVersion: 1 as const,
	settings: { "stream.hlsSegmentDurationSeconds": 6 },
};

describe("admin system settings", () => {
	test("the grouped settings are read and patched with the body verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.get();
		await client.admin.settings.update({ "server.port": 8096, "ui.theme": "dark" });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/settings`, body: undefined },
			{ method: "PATCH", url: `${BASE_URL}/admin/settings`, body: { "server.port": 8096, "ui.theme": "dark" } },
		]);
	});

	test("the remote access diagnostics are read from the system route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getRemoteAccessDiagnostics();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/system/remote-access`, body: undefined }]);
	});

	test("a settings import preview forces dryRun true over the file", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.previewSettingsImport(importFile);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/settings/import`, body: { ...importFile, dryRun: true } }]);
	});

	test("a settings import applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.importSystemSettings({ ...importFile, confirmToken: "token-1" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/settings/import`, body: { ...importFile, confirmToken: "token-1", dryRun: false } },
		]);
		expectTypeOf<Parameters<typeof client.admin.settings.importSystemSettings>[0]>().toEqualTypeOf<
			ImportSystemSettings & Omit<MaintenanceConfirmBody, "dryRun">
		>();
	});

	test("a settings reset preview forces dryRun true, with and without keys", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.previewSettingsReset();
		await client.admin.settings.previewSettingsReset({ keys: ["server.port"] });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { dryRun: true } },
			{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { keys: ["server.port"], dryRun: true } },
		]);
	});

	test("a settings reset applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.resetSystemSettings({ keys: ["server.port"], confirmToken: "token-2" });
		await client.admin.settings.resetSystemSettings({ confirmToken: "token-3" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/settings/reset`,
				body: { keys: ["server.port"], confirmToken: "token-2", dryRun: false },
			},
			{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { confirmToken: "token-3", dryRun: false } },
		]);
		expectTypeOf<Parameters<typeof client.admin.settings.resetSystemSettings>[0]>().toEqualTypeOf<
			(ResetSystemSettings & Omit<Partial<MaintenanceConfirmBody>, "dryRun">) | undefined
		>();
	});

	test("a bare settings reset still sends dryRun false and lets the server refuse the missing token", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.resetSystemSettings();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { dryRun: false } }]);
	});
});

describe("admin maintenance and updates", () => {
	test("a maintenance operation status is read from its encoded route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getMaintenanceStatus("op/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/maintenance-operations/op%2F1`, body: undefined }]);
	});

	test("the update status is read and a check posts without a body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getUpdateStatus();
		await client.admin.settings.checkForUpdates();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/update`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/update/check`, body: undefined },
		]);
	});

	test("an update install preview forces dryRun true and the install applies with dryRun false", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.previewUpdateInstall("server", { force: true });
		await client.admin.settings.installUpdate("server", { force: true, confirmToken: "token-4" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "server", force: true, dryRun: true } },
			{
				method: "POST",
				url: `${BASE_URL}/admin/update/install`,
				body: { target: "server", force: true, confirmToken: "token-4", dryRun: false },
			},
		]);
	});

	test("an update rollback preview forces dryRun true and the rollback applies with dryRun false", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.previewUpdateRollback("web");
		await client.admin.settings.rollbackUpdate("web", { confirmToken: "token-5" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/update/rollback`, body: { target: "web", dryRun: true } },
			{
				method: "POST",
				url: `${BASE_URL}/admin/update/rollback`,
				body: { target: "web", confirmToken: "token-5", dryRun: false },
			},
		]);
	});
});

describe("admin system reads", () => {
	test("processes, stats and cache stats are read from their system routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.listProcesses();
		await client.admin.settings.getStats();
		await client.admin.settings.getCacheStats();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/system/processes`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/admin/system`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/admin/system/caches`, body: undefined },
		]);
	});

	test("an image cache purge carries its dryRun in the query", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.purgeImageCache();
		await client.admin.settings.purgeImageCache({ dryRun: false });

		expect(sent).toEqual([
			{ method: "DELETE", url: `${BASE_URL}/admin/system/caches/images`, body: undefined },
			{ method: "DELETE", url: `${BASE_URL}/admin/system/caches/images?dryRun=false`, body: undefined },
		]);
	});

	test("analytics carries its day window only when asked", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getAnalytics();
		await client.admin.settings.getAnalytics(7);

		const [first, second] = [new URL(sent[0]?.url ?? ""), new URL(sent[1]?.url ?? "")];
		expect(first.pathname).toBe("/v1/admin/analytics");
		expect(first.searchParams.has("days")).toBe(false);
		expect(second.searchParams.get("days")).toBe("7");
	});

	test("ffmpeg capabilities are read and refreshed from the system routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getFfmpegCapabilities();
		await client.admin.settings.refreshFfmpegCapabilities();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/system/ffmpeg`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/system/ffmpeg/refresh`, body: undefined },
		]);
	});

	test("the filesystem browse carries its path only when asked", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.browseFilesystem();
		await client.admin.settings.browseFilesystem("/media");

		const [first, second] = [new URL(sent[0]?.url ?? ""), new URL(sent[1]?.url ?? "")];
		expect(first.pathname).toBe("/v1/admin/directories");
		expect(first.searchParams.has("path")).toBe(false);
		expect(second.searchParams.get("path")).toBe("/media");
	});

	test("the pre-major checklist is read from the upgrade readiness route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getPreMajorChecklist();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/system/upgrade-readiness`, body: undefined }]);
	});
});

describe("admin notification webhook and announcement", () => {
	test("the notification webhook is read and patched with the body verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getNotificationWebhook();
		await client.admin.settings.updateNotificationWebhook({ url: "https://hooks.example.test/notify", types: ["security"] });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/notification-webhook`, body: undefined },
			{
				method: "PATCH",
				url: `${BASE_URL}/admin/notification-webhook`,
				body: { url: "https://hooks.example.test/notify", types: ["security"] },
			},
		]);
	});

	test("the announcement is read and deleted from its route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getAnnouncement();
		await client.admin.settings.deleteAnnouncement();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/announcement`, body: undefined },
			{ method: "DELETE", url: `${BASE_URL}/admin/announcement`, body: undefined },
		]);
	});
});
