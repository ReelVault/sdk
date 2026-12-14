import { describe, expect, expectTypeOf, test } from "bun:test";
import type { MaintenanceConfirmBody } from "../../common/admin-maintenance";
import type { ImportSystemSettings, ResetSystemSettings } from "../../common/settings";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin settings methods without a pin yet (`exportSystemSettings`
 * and the import in `feature-contracts.test.ts`; `cancelUpdate`, `getUpdateHistory`,
 * `previewInstallAll` and `installAll` in `v1-4-routes.test.ts`; the provider
 * configurations and `getResources` in `contracts.test.ts`; `updateAnnouncement`
 * in `v1-4-routes.test.ts`): a recording fetcher makes method, URL, query and body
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

		await client.admin.getSystemSettings();
		await client.admin.updateSystemSettings({ "server.port": 8096, "ui.theme": "dark" });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/settings`, body: undefined },
			{ method: "PATCH", url: `${BASE_URL}/admin/settings`, body: { "server.port": 8096, "ui.theme": "dark" } },
		]);
	});

	test("the remote access diagnostics are read from the system route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getRemoteAccessDiagnostics();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/system/remote-access`, body: undefined }]);
	});

	test("a settings import preview forces dryRun true over the file", async () => {
		const { client, sent } = recordingClient();

		await client.admin.previewSettingsImport(importFile);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/settings/import`, body: { ...importFile, dryRun: true } }]);
	});

	test("a settings import applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient();

		await client.admin.importSystemSettings({ ...importFile, confirmToken: "token-1" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/settings/import`, body: { ...importFile, confirmToken: "token-1", dryRun: false } },
		]);
		expectTypeOf<Parameters<typeof client.admin.importSystemSettings>[0]>().toEqualTypeOf<
			ImportSystemSettings & Omit<MaintenanceConfirmBody, "dryRun">
		>();
	});

	test("a settings reset preview forces dryRun true, with and without keys", async () => {
		const { client, sent } = recordingClient();

		await client.admin.previewSettingsReset();
		await client.admin.previewSettingsReset({ keys: ["server.port"] });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { dryRun: true } },
			{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { keys: ["server.port"], dryRun: true } },
		]);
	});

	test("a settings reset applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient();

		await client.admin.resetSystemSettings({ keys: ["server.port"], confirmToken: "token-2" });
		await client.admin.resetSystemSettings({ confirmToken: "token-3" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/settings/reset`,
				body: { keys: ["server.port"], confirmToken: "token-2", dryRun: false },
			},
			{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { confirmToken: "token-3", dryRun: false } },
		]);
		expectTypeOf<Parameters<typeof client.admin.resetSystemSettings>[0]>().toEqualTypeOf<
			(ResetSystemSettings & Omit<Partial<MaintenanceConfirmBody>, "dryRun">) | undefined
		>();
	});

	test("a bare settings reset still sends dryRun false and lets the server refuse the missing token", async () => {
		const { client, sent } = recordingClient();

		await client.admin.resetSystemSettings();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/settings/reset`, body: { dryRun: false } }]);
	});
});

describe("admin maintenance and updates", () => {
	test("a maintenance operation status is read from its encoded route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getMaintenanceStatus("op/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/maintenance-operations/op%2F1`, body: undefined }]);
	});

	test("the update status is read and a check posts without a body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getUpdateStatus();
		await client.admin.checkForUpdates();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/update`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/update/check`, body: undefined },
		]);
	});

	test("an update install preview forces dryRun true and the install applies with dryRun false", async () => {
		const { client, sent } = recordingClient();

		await client.admin.previewUpdateInstall("server", { force: true });
		await client.admin.installUpdate("server", { force: true, confirmToken: "token-4" });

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

		await client.admin.previewUpdateRollback("web");
		await client.admin.rollbackUpdate("web", { confirmToken: "token-5" });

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

		await client.admin.getProcesses();
		await client.admin.getStats();
		await client.admin.getCacheStats();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/system/processes`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/admin/system`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/admin/system/caches`, body: undefined },
		]);
	});

	test("an image cache purge carries its dryRun in the query", async () => {
		const { client, sent } = recordingClient();

		await client.admin.purgeImageCache();
		await client.admin.purgeImageCache({ dryRun: false });

		expect(sent).toEqual([
			{ method: "DELETE", url: `${BASE_URL}/admin/system/caches/images`, body: undefined },
			{ method: "DELETE", url: `${BASE_URL}/admin/system/caches/images?dryRun=false`, body: undefined },
		]);
	});

	test("analytics carries its day window only when asked", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getAnalytics();
		await client.admin.getAnalytics(7);

		const [first, second] = [new URL(sent[0]?.url ?? ""), new URL(sent[1]?.url ?? "")];
		expect(first.pathname).toBe("/v1/admin/analytics");
		expect(first.searchParams.has("days")).toBe(false);
		expect(second.searchParams.get("days")).toBe("7");
	});

	test("ffmpeg capabilities are read and refreshed from the system routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getFfmpegCapabilities();
		await client.admin.refreshFfmpegCapabilities();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/system/ffmpeg`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/system/ffmpeg/refresh`, body: undefined },
		]);
	});

	test("the filesystem browse carries its path only when asked", async () => {
		const { client, sent } = recordingClient();

		await client.admin.browseFilesystem();
		await client.admin.browseFilesystem("/media");

		const [first, second] = [new URL(sent[0]?.url ?? ""), new URL(sent[1]?.url ?? "")];
		expect(first.pathname).toBe("/v1/admin/directories");
		expect(first.searchParams.has("path")).toBe(false);
		expect(second.searchParams.get("path")).toBe("/media");
	});

	test("the pre-major checklist is read from the upgrade readiness route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getPreMajorChecklist();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/system/upgrade-readiness`, body: undefined }]);
	});
});

describe("admin notification webhook and announcement", () => {
	test("the notification webhook is read and patched with the body verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.getNotificationWebhook();
		await client.admin.updateNotificationWebhook({ url: "https://hooks.example.test/notify", types: ["security"] });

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

		await client.admin.getAnnouncement();
		await client.admin.deleteAnnouncement();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/announcement`, body: undefined },
			{ method: "DELETE", url: `${BASE_URL}/admin/announcement`, body: undefined },
		]);
	});
});
