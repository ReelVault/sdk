import { describe, expect, expectTypeOf, test } from "bun:test";

import type { AdminAuditEntry } from "../../common/admin-audit";
import type { AdminLogEntry } from "../../common/admin-logs";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin log and audit methods without a pin yet (`deleteFile`
 * in `admin-deletes.test.ts`; `bulkDeleteFiles` and the log/audit page queries in
 * `feature-contracts.test.ts`; `exportAudit` and `downloadBundle` in
 * `resource-routes.contracts.test.ts`), plus the `fields` projection pins for `list`/`listAudit`.
 */

describe("admin log files", () => {
	test("the log files are listed from the log-files route", async () => {
		const { client, sent } = recordingClient([{ id: "app.log", name: "app.log" }]);

		const files = await client.admin.logs.listFiles();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/log-files`, body: undefined }]);
		expect(files[0]?.id).toBe("app.log");
	});

	test("a log file download uses the raw transport on its encoded route", async () => {
		const { client, sent } = recordingClient();

		const response = await client.admin.logs.downloadFile("app/2026.log");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/log-files/app%2F2026.log`, body: undefined }]);
		expect(response).toBeInstanceOf(Response);
	});

	test("a live session log download uses the raw transport on its encoded route", async () => {
		const { client, sent } = recordingClient();

		const response = await client.admin.logs.getLiveSessionLog("session/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/live-activity/session%2F1/log`, body: undefined }]);
		expect(response).toBeInstanceOf(Response);
	});
});

describe("admin logs projection", () => {
	test("list sends its fields projection and types the rows by it", async () => {
		const { client, sent } = recordingClient({ data: [{ levelName: "error", timestamp: "2026-01-01T00:00:00.000Z" }] });

		const page = await client.admin.logs.list({ fields: "levelName,timestamp" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/logs");
		expect(url.searchParams.get("fields")).toBe("levelName,timestamp");
		expectTypeOf(page.data).toEqualTypeOf<Array<{ levelName: string; timestamp: string }>>();
	});

	test("list without a projection returns full log entries", async () => {
		const { client } = recordingClient();

		const page = await client.admin.logs.list();

		expectTypeOf(page.data).toEqualTypeOf<AdminLogEntry[]>();
	});
});

describe("admin audit", () => {
	test("the audit summary carries its filters as query values", async () => {
		const { client, sent } = recordingClient();

		await client.admin.logs.getAuditSummary({ action: "create", resourceType: "api_key", q: "rotate", limit: 5 });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/audit/summary");
		expect(url.searchParams.get("action")).toBe("create");
		expect(url.searchParams.get("resourceType")).toBe("api_key");
		expect(url.searchParams.get("q")).toBe("rotate");
		expect(url.searchParams.get("limit")).toBe("5");
	});

	test("the audit options are read from the facets route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.logs.getAuditOptions();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/audit/facets`, body: undefined }]);
	});

	test("listAudit sends its fields projection and types the rows by it", async () => {
		const { client, sent } = recordingClient({ data: [{ id: "a-1", action: "update" }] });

		const page = await client.admin.logs.listAudit({ fields: "id,action" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/audit");
		expect(url.searchParams.get("fields")).toBe("id,action");
		expectTypeOf(page.data).toEqualTypeOf<Array<{ id: string; action: "create" | "update" | "delete" }>>();
	});

	test("listAudit without a projection returns full audit entries", async () => {
		const { client } = recordingClient();

		const page = await client.admin.logs.listAudit();

		expectTypeOf(page.data).toEqualTypeOf<AdminAuditEntry[]>();
	});
});

describe("admin resource exports", () => {
	test("a resources export uses the raw transport with its query", async () => {
		const { client, sent } = recordingClient();

		const response = await client.admin.logs.exportResources({ hours: 24, format: "csv" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/system/resources/export?hours=24&format=csv`, body: undefined }]);
		expect(response).toBeInstanceOf(Response);
	});
});
