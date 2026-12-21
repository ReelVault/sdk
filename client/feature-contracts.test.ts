import { describe, expect, test } from "bun:test";

import { BASE_URL, ORIGIN, recordingClient, type SentRequest } from "../tests/helpers/recording-client";
import type { Fetcher } from "./core/types";
import { ReelVaultClient } from "./index";

/**
 * Request contracts of the methods 1.3.0 added: each sends the documented method, path and body or query.
 * A recording fetcher stands in for the server, as in `contracts.test.ts`.
 */

describe("1.3.0 request contracts", () => {
	test("dismissing a continue-watching title sends a PATCH with dismissed true for that title", async () => {
		const { client, sent } = recordingClient();

		await client.me.updateContinueWatchingState("title-1", { dismissed: true });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/title-1`, body: { dismissed: true } }]);
	});

	test("the catalog filter options and the two-factor state are read from their routes", async () => {
		const { client, sent } = recordingClient();

		await client.catalog.getFilterOptions();
		await client.me.getTwoFactor();

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/metadata/filter-options`,
			`GET ${BASE_URL}/me/two-factor`,
		]);
	});

	test("the health probes are read from the live and ready routes", async () => {
		const { client, sent } = recordingClient();

		await client.health.live();
		await client.health.ready();

		expect(sent.map((request) => request.url)).toEqual([`${BASE_URL}/health/live`, `${BASE_URL}/health/ready`]);
	});

	test("a log cleanup dry run posts the flag and the age in the body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.logs.bulkDeleteFiles(7, { dryRun: true });

		expect(sent[0]?.body).toEqual({ olderThanDays: 7, dryRun: true });
		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/admin/log-files/bulk-delete`);
	});

	test("the resource window is sent as the hours query", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.getResources({ hours: 6 });

		expect(new URL(sent[0]?.url ?? "").searchParams.get("hours")).toBe("6");
		expect(sent[0]?.method).toBe("GET");
	});

	test("queueing a season sends its id as the body", async () => {
		const { client, sent } = recordingClient();

		await client.downloads.queueSeason({ seasonId: "season-1" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/downloads/bulk-create`, body: { seasonId: "season-1", scope: "season" } },
		]);
	});

	test("a password change sends the current and the new password", async () => {
		const { client, sent } = recordingClient();

		await client.me.changePassword({ currentPassword: "old-password", newPassword: "new-password" });

		expect(sent).toEqual([
			{
				method: "PUT",
				url: `${BASE_URL}/me/password`,
				body: { currentPassword: "old-password", newPassword: "new-password" },
			},
		]);
	});

	test("releasing the caller's playback sessions is one bulk-delete POST on the caller's route", async () => {
		const { client, sent } = recordingClient();

		await client.playbackSessions.releaseMine();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/playback-sessions/bulk-delete`, body: { all: true } }]);
	});
});

describe("1.3.0 admin and resource request contracts", () => {
	const param = (request: SentRequest | undefined, name: string) => new URL(request?.url ?? "").searchParams.get(name);

	test("cancelling an update sends the target it cancels", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.cancelUpdate("web");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/update/cancel`, body: { target: "web" } }]);
	});

	test("the update history is paged", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.listUpdateHistory({ page: 2, limit: 5 });

		expect(sent[0]?.url).toBe(`${BASE_URL}/admin/update/history?page=2&limit=5`);
		expect(param(sent[0], "page")).toBe("2");
		expect(param(sent[0], "limit")).toBe("5");
	});

	test("a worker's scheduled runs are switched with a PATCH that carries the flag", async () => {
		const { client, sent } = recordingClient();

		await client.admin.workers.update("check-updates", { enabled: false });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/admin/workers/check-updates`, body: { enabled: false } }]);
	});

	test("registration invites are issued, listed and withdrawn through their routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.createRegistrationInvite();
		await client.admin.users.listRegistrationInvites();
		await client.admin.users.revokeRegistrationInvite("invite-1");

		expect(sent.map((request) => `${request.method} ${new URL(request.url).pathname}`)).toEqual([
			"POST /v1/admin/registration-invites",
			"GET /v1/admin/registration-invites",
			"DELETE /v1/admin/registration-invites/invite-1",
		]);
	});

	test("a failed worker job is retried through its job route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.workers.retryJob("job-1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/jobs/job-1/retry`, body: undefined }]);
	});

	test("the worker job list and the active operations are filtered by status on the server", async () => {
		const { client, sent } = recordingClient();

		await client.admin.workers.listJobs({ status: "failed", limit: 10 });
		await client.admin.workers.listOperations({ status: "active" });

		expect(sent[0]?.url.startsWith(`${BASE_URL}/admin/jobs?`)).toBe(true);
		expect(param(sent[0], "status")).toBe("failed");
		expect(param(sent[1], "status")).toBe("active");
	});

	test("a user's sessions are paged under that user", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.listSessions("user-1", { page: 1, limit: 10 });

		expect(new URL(sent[0]?.url ?? "").pathname).toBe("/v1/admin/sessions");
		expect(param(sent[0], "userId")).toBe("user-1");
		expect(param(sent[0], "limit")).toBe("10");
	});

	test("a plugin's content-security-policy choice is a PATCH of the cspEnabled flag", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.updateCsp("org.example.plugin", false);

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/admin/plugins/org.example.plugin`, body: { cspEnabled: false } }]);
	});

	test("a plugin's configuration is exported, imported and reset through its config routes", async () => {
		const { client, sent } = recordingClient();
		const exported = {
			format: "reelvault.plugin-config" as const,
			formatVersion: 1 as const,
			pluginId: "org.example.plugin",
			values: { region: "eu" },
		};

		await client.admin.plugins.exportConfig("org.example.plugin");
		await client.admin.plugins.importConfig("org.example.plugin", exported);
		await client.admin.plugins.resetConfig("org.example.plugin", { keys: ["region"] });

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/admin/plugins/org.example.plugin/config/export`,
			`POST ${BASE_URL}/admin/plugins/org.example.plugin/config/import`,
			`DELETE ${BASE_URL}/admin/plugins/org.example.plugin/config`,
		]);
		expect(sent[1]?.body).toEqual(exported);
		expect(sent[2]?.body).toEqual({ keys: ["region"] });
	});

	test("the plugin interface switches are read, saved and reset on the plugin's ui route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.getUiSettings("org.example.plugin");
		await client.admin.plugins.updateUiSettings("org.example.plugin", { enabled: false, disabledKeys: ["button.refresh"] });
		await client.admin.plugins.resetUiSettings("org.example.plugin");

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/plugins/org.example.plugin/ui`, body: undefined },
			{
				method: "PUT",
				url: `${BASE_URL}/admin/plugins/org.example.plugin/ui`,
				body: { enabled: false, disabledKeys: ["button.refresh"] },
			},
			{ method: "DELETE", url: `${BASE_URL}/admin/plugins/org.example.plugin/ui`, body: undefined },
		]);
	});

	test("the log query carries its level, module, dates and text", async () => {
		const { client, sent } = recordingClient();

		await client.admin.logs.list({ level: "error", module: "scanner", from: "2026-10-01", to: "2026-10-10", q: "timeout" });

		expect(param(sent[0], "level")).toBe("error");
		expect(param(sent[0], "module")).toBe("scanner");
		expect(param(sent[0], "from")).toBe("2026-10-01");
		expect(param(sent[0], "to")).toBe("2026-10-10");
		expect(param(sent[0], "q")).toBe("timeout");
	});

	test("the audit query carries its action, resource type, administrator and text", async () => {
		const { client, sent } = recordingClient();

		await client.admin.logs.listAudit({ action: "update", resourceType: "api_key", actorUserId: "user-1", q: "rotate" });

		expect(param(sent[0], "action")).toBe("update");
		expect(param(sent[0], "resourceType")).toBe("api_key");
		expect(param(sent[0], "actorUserId")).toBe("user-1");
		expect(param(sent[0], "q")).toBe("rotate");
	});

	test("an API key is rotated with a POST and edited with a PATCH", async () => {
		const { client, sent } = recordingClient();

		await client.admin.apiKeys.rotateApiKey("key-1");
		await client.admin.apiKeys.update("key-1", { name: "renamed" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/api-keys/key-1/rotate`, body: undefined },
			{ method: "PATCH", url: `${BASE_URL}/admin/api-keys/key-1`, body: { name: "renamed" } },
		]);
	});

	test("plugin contributions are read from the admin route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.getContributions("org.example.plugin");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/plugins/org.example.plugin/contributions`, body: undefined }]);
	});

	test("the system settings export is a GET and the import posts the versioned file", async () => {
		const { client, sent } = recordingClient();
		const file = {
			format: "reelvault.settings" as const,
			formatVersion: 1 as const,
			settings: { "stream.hlsSegmentDurationSeconds": 6 },
			confirmToken: "token",
		};

		await client.admin.settings.exportSystemSettings();
		await client.admin.settings.importSystemSettings(file);

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/settings/export`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/admin/settings/import`, body: { ...file, dryRun: false } },
		]);
	});

	test("the ended live sessions are read with their limit", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.listEndedLiveSessions({ limit: 20 });

		expect(new URL(sent[0]?.url ?? "").pathname).toBe("/v1/admin/live-activity/history");
		expect(param(sent[0], "limit")).toBe("20");
	});

	test("the notification page is filtered by read state and type on the server", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.list({ unreadOnly: true, type: "security", page: 1, limit: 10 });

		expect(new URL(sent[0]?.url ?? "").pathname).toBe("/v1/me/notifications");
		expect(param(sent[0], "type")).toBe("security");
		expect(param(sent[0], "read")).toBe("false");
	});

	test("marking all notifications read sends the type that the tab shows", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.markAllRead("new_episode");

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/notifications/bulk-update`, body: { all: true, type: "new_episode", patch: { read: true } } },
		]);
	});

	test("removing notifications sends one DELETE, or a POST with the ids for a group", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.delete("n-1");
		await client.notifications.bulkDelete(["n-2", "n-3"]);

		expect(sent).toEqual([
			{ method: "DELETE", url: `${BASE_URL}/me/notifications/n-1`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/me/notifications/bulk-delete`, body: { ids: ["n-2", "n-3"] } },
		]);
	});

	test("copying the preferences of another profile names the source profile", async () => {
		const { client, sent } = recordingClient();

		await client.profiles.copyPreferences("profile-1", "profile-2");

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/profiles/profile-1/preferences/copy`, body: { sourceProfileId: "profile-2" } },
		]);
	});

	test("a library's scans are cancelled through the library's scan route", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.cancelScan("lib-1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/libraries/lib-1/scan`, body: undefined }]);
	});

	test("a download is cancelled or retried through its job routes", async () => {
		const { client, sent } = recordingClient();

		await client.downloads.cancel("job-1");
		await client.downloads.retry("job-1");

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/downloads/job-1/cancel`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/me/downloads/job-1/retry`, body: undefined },
		]);
	});

	test("the worker watchdog state is read from its route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.workers.getWatchdog();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/workers/watchdog`, body: undefined }]);
	});

	test("a database backup is sent as a form to the merged backups route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.database.uploadBackup(new Blob(["sqlite"]));

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/admin/database/backups`);
		const form = sent[0]?.body as FormData;
		expect(form).toBeInstanceOf(FormData);
		expect([...form.keys()]).toEqual(["file"]);
		const file = form.get("file") as File;
		expect(file).toBeInstanceOf(File);
		expect(file.name).toBe("backup.sqlite");
		expect(await file.text()).toBe("sqlite");
	});

	test("a subtitle file is sent as a form to the merged create route", async () => {
		const { client, sent } = recordingClient();

		await client.subtitles.upload({ mediaFileId: "file-1", language: "en", file: new Blob(["WEBVTT"]), fileName: "en.vtt" });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/subtitles`);
		const form = sent[0]?.body as FormData;
		expect(form).toBeInstanceOf(FormData);
		expect(form.get("mediaFileId")).toBe("file-1");
		expect(form.get("language")).toBe("en");
		expect(form.has("label")).toBe(false);
		const file = form.get("file") as File;
		expect(file).toBeInstanceOf(File);
		expect(file.name).toBe("en.vtt");
		expect(await file.text()).toBe("WEBVTT");
	});

	test("marker lines are imported as plain text", async () => {
		const requests: Array<{ url: string; method: string | undefined; contentType: string | null; body: unknown }> = [];
		const fetcher: Fetcher = (url, options) => {
			requests.push({ url, method: options.method, contentType: new Headers(options.headers).get("content-type"), body: options.body });

			return Promise.resolve(Response.json({ ok: true }));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });
		const lines = '{"mediaFileId":"file-1","type":"intro","startSeconds":0,"endSeconds":30}';

		await client.media.importMarkers(lines);

		expect(requests).toEqual([
			{ url: `${BASE_URL}/markers/import`, method: "POST", contentType: "text/plain; charset=utf-8", body: lines },
		]);
	});
});

describe("account security requests", () => {
	test("sessions, two-factor and sign-in verification use the caller's account routes", async () => {
		const { client, sent } = recordingClient();

		await client.me.listSessions();
		await client.me.revokeOtherSessions();
		await client.me.revokeSession("session 1");
		await client.me.startTwoFactor("pw");
		await client.me.confirmTwoFactor({ code: "123456" });
		await client.me.disableTwoFactor("pw");
		await client.me.regenerateBackupCodes("pw");
		await client.auth.verifyTwoFactor({ method: "backupCode", code: "abc" });

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/me/sessions`,
			`POST ${BASE_URL}/me/sessions/revoke-others`,
			`DELETE ${BASE_URL}/me/sessions/session%201`,
			`POST ${BASE_URL}/me/two-factor`,
			`POST ${BASE_URL}/me/two-factor/confirm`,
			`POST ${BASE_URL}/me/two-factor/disable`,
			`POST ${BASE_URL}/me/two-factor/backup-codes`,
			`POST ${BASE_URL}/auth/two-factor/verify`,
		]);
	});
});
