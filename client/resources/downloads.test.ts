import { describe, expect, expectTypeOf, test } from "bun:test";

import type { DownloadPlanQuery } from "../../common/downloads";
import type { SentRequest } from "../../tests/helpers/recording-client";
import type { Fetcher } from "../core/types";
import { ReelVaultClient, ReelVaultError } from "../index";
import type { DownloadsClient } from "./downloads";

/**
 * Transport pins for the download routes without a pin yet: a recording
 * fetcher makes method, URL, query and body the observable result, so a
 * route regression fails here instead of at a consumer.
 */

const ORIGIN = "http://reelvault.test";
const BASE_URL = `${ORIGIN}/v1`;

function recordingClient(response: unknown, status = 200): { client: ReelVaultClient; sent: SentRequest[] } {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({
			method: options.method ?? "GET",
			url,
			body: typeof options.body === "string" ? JSON.parse(options.body) : (options.body ?? undefined),
		});

		return Promise.resolve(
			new Response(typeof response === "string" ? response : JSON.stringify(response), {
				status,
				headers: { "content-type": typeof response === "string" ? "text/plain" : "application/json" },
			}),
		);
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("download routes", () => {
	test("list sends paging, status and include=display as query values", async () => {
		const { client, sent } = recordingClient({
			data: [],
			page: 2,
			limit: 20,
			total: 0,
			totalPages: 0,
			hasMore: false,
			quota: { usedBytes: 0, maxBytes: 0 },
		});

		await client.downloads.list({ page: 2, limit: 20, status: "pending", include: ["display"] });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/me/downloads?page=2&limit=20&status=pending&include=display`, body: undefined },
		]);
	});

	test("create posts the media file and quality", async () => {
		const { client, sent } = recordingClient({ id: "job-1" });

		await client.downloads.create({ mediaFileId: "file-1", quality: "1080p" });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/downloads`, body: { mediaFileId: "file-1", quality: "1080p" } }]);
	});

	test("getDownloadStatus encodes the job id and sends fields with include=display; the projected id field is typed", async () => {
		const { client, sent } = recordingClient({ id: "job/1", title: "Solaris" });

		const result = await client.downloads.getDownloadStatus("job/1", { fields: "id,title", include: ["display"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/downloads/job%2F1");
		expect(url.searchParams.get("fields")).toBe("id,title");
		expect(url.searchParams.get("include")).toBe("display");
		expectTypeOf(result.id).toEqualTypeOf<string>();
	});

	test("getDownloadStatus rejects on a 404 and on a 500", async () => {
		const missing = recordingClient({ statusCode: 404, code: "download.not_found" }, 404);

		const missingPending = missing.client.downloads.getDownloadStatus("job-1");

		await expect(missingPending).rejects.toBeInstanceOf(ReelVaultError);
		await expect(missingPending).rejects.toMatchObject({ status: 404, code: "download.not_found" });

		const failing = recordingClient({ statusCode: 500, code: "download.failed" }, 500);
		const pending = failing.client.downloads.getDownloadStatus("job-1");

		await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
		await expect(pending).rejects.toMatchObject({ status: 500, code: "download.failed" });
	});

	test("getSmartPlan is typed by the named bounded plan query", () => {
		expectTypeOf<Parameters<DownloadsClient["getSmartPlan"]>[0]>().toEqualTypeOf<DownloadPlanQuery>();
	});

	test("getFileUrl builds the absolute encoded file path without a query", () => {
		const { client } = recordingClient({});

		expect(client.downloads.getFileUrl("job/1")).toBe(`${BASE_URL}/me/downloads/job%2F1/file`);
	});

	test("delete sends a DELETE for the encoded job id", async () => {
		const { client, sent } = recordingClient({});

		await client.downloads.delete("job/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/downloads/job%2F1`, body: undefined }]);
	});

	test("queueSmart posts the next-episodes scope without a dry run", async () => {
		const { client, sent } = recordingClient({ plan: { metadataId: "meta-1" }, results: [] });

		await client.downloads.queueSmart({ metadataId: "meta-1", limit: 5 });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/me/downloads/bulk-create`,
				body: { metadataId: "meta-1", limit: 5, scope: "next-episodes", dryRun: false },
			},
		]);
	});

	test("bulk cancel, retry and delete post to their own routes", async () => {
		const { client, sent } = recordingClient({
			dryRun: false,
			summary: { ok: 1, failed: 0, skipped: 0 },
			results: [{ id: "job-1", status: "ok" }],
		});

		await client.downloads.bulkCancel(["job-0"]);
		await client.downloads.bulkRetry(["job-1"]);
		await client.downloads.bulkDelete(["job-2"]);

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/downloads/bulk-cancel`, body: { ids: ["job-0"] } },
			{ method: "POST", url: `${BASE_URL}/me/downloads/bulk-retry`, body: { ids: ["job-1"] } },
			{ method: "POST", url: `${BASE_URL}/me/downloads/bulk-delete`, body: { ids: ["job-2"] } },
		]);
	});

	test("getAutoDeletePreview reads the preview route", async () => {
		const { client, sent } = recordingClient({ count: 3, retentionDays: 30 });

		const preview = await client.downloads.getAutoDeletePreview();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/downloads/auto-delete/preview`, body: undefined }]);
		expect(preview.count).toBe(3);
	});
});
