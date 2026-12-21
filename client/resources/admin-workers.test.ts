import { describe, expect, expectTypeOf, test } from "bun:test";

import type { DownloadStatus } from "../../common/downloads";
import type { WorkerJob, WorkerJobState, WorkerSummary } from "../../common/workers";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin worker, job, operation and download methods
 * without a pin yet (`update`, `retryJob` and the status-filtered
 * job list are pinned in `feature-contracts.test.ts`): a recording fetcher
 * makes method, URL, query and body the observable result, so a route
 * regression fails here instead of at a consumer.
 */

describe("admin workers", () => {
	test("the workers are read from their route", async () => {
		const { client, sent } = recordingClient([{ id: "scanner" }]);

		const workers = await client.admin.workers.list();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/workers`, body: undefined }]);
		expect(workers[0]?.id).toBe("scanner");
	});

	test("a single worker is read from its encoded route", async () => {
		const { client, sent } = recordingClient({
			id: "scanner",
			name: "Scanner",
			category: "library",
			concurrency: 1,
			timeoutMs: 1000,
			stats: { workerId: "scanner", concurrency: 1, timeoutMs: 1000, waiting: 0, active: 0, completed: 0, failed: 0 },
			triggers: [],
			scheduleEnabled: true,
		});

		const worker = await client.admin.workers.get("w/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/workers/w%2F1`, body: undefined }]);
		expectTypeOf(worker).toEqualTypeOf<WorkerSummary>();
		expect(worker.id).toBe("scanner");
	});

	test("a worker is run with its data verbatim to the encoded run route", async () => {
		const { client, sent } = recordingClient({ success: true, jobId: "job-1" });

		await client.admin.workers.run("w/1", { force: true });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/workers/w%2F1/run`, body: { force: true } }]);
	});

	test("a worker run without data sends no body", async () => {
		const { client, sent } = recordingClient({ success: true, jobId: "job-1" });

		await client.admin.workers.run("scanner");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/workers/scanner/run`, body: undefined }]);
	});

	test("a worker category is run through the bulk-run route with its category", async () => {
		const { client, sent } = recordingClient({ success: true, started: [], skipped: [] });

		await client.admin.workers.runCategory("library");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/workers/bulk-run`, body: { category: "library" } }]);
	});

	test("a worker is cancelled through its encoded cancel route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.admin.workers.cancel("w/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/workers/w%2F1/cancel`, body: undefined }]);
	});

	test("all workers are cancelled through bulk-cancel with the options as the body", async () => {
		const { client, sent } = recordingClient({ success: true, cancelled: 0 });

		await client.admin.workers.bulkCancel({ dryRun: true });
		await client.admin.workers.bulkCancel();

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/workers/bulk-cancel`, body: { dryRun: true } },
			{ method: "POST", url: `${BASE_URL}/admin/workers/bulk-cancel`, body: {} },
		]);
	});

	test("worker history is purged with an empty body by default and the options verbatim when given", async () => {
		const { client, sent } = recordingClient({ success: true, deleted: 0 });

		await client.admin.workers.bulkDeleteJobHistory();
		await client.admin.workers.bulkDeleteJobHistory({ status: "failed", olderThanDays: 30 });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/jobs/bulk-delete`, body: {} },
			{ method: "POST", url: `${BASE_URL}/admin/jobs/bulk-delete`, body: { status: "failed", olderThanDays: 30 } },
		]);
	});

	test("a worker job is cancelled through its encoded cancel route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.admin.workers.cancelJob("job/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/jobs/job%2F1/cancel`, body: undefined }]);
	});
});

describe("admin worker jobs", () => {
	test("listJobs sends its filters and projection and types the rows by fields", async () => {
		const { client, sent } = recordingClient({
			data: [{ id: "job-1", status: "failed" }],
			page: 1,
			limit: 10,
			total: 1,
			totalPages: 1,
			hasMore: false,
		});

		const page = await client.admin.workers.listJobs({ status: "failed", limit: 10, fields: "id,status" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/jobs");
		expect(url.searchParams.get("status")).toBe("failed");
		expect(url.searchParams.get("limit")).toBe("10");
		expect(url.searchParams.get("fields")).toBe("id,status");
		expectTypeOf(page.data).toEqualTypeOf<Array<{ id: string; status: WorkerJobState }>>();
	});

	test("listJobs without a projection returns full job rows", async () => {
		const { client } = recordingClient();

		const page = await client.admin.workers.listJobs();

		expectTypeOf(page.data).toEqualTypeOf<WorkerJob[]>();
	});
});

describe("admin worker operations", () => {
	test("an operation is resumed through its encoded resume route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.admin.workers.resumeOperation("op/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/operations/op%2F1/resume`, body: undefined }]);
	});

	test("an operation is read from its encoded route", async () => {
		const { client, sent } = recordingClient({ id: "op-1" });

		const operation = await client.admin.workers.getOperation("op/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/operations/op%2F1`, body: undefined }]);
		expect(operation.id).toBe("op-1");
	});

	test("an operation's jobs are paged with their status and search filters", async () => {
		const { client, sent } = recordingClient({ data: [], summary: {}, page: 1, limit: 10, total: 0, totalPages: 0, hasMore: false });

		await client.admin.workers.listOperationJobs("op/1", { page: 1, limit: 10, status: "running", q: "scan" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/operations/op%2F1/jobs");
		expect(url.searchParams.get("page")).toBe("1");
		expect(url.searchParams.get("limit")).toBe("10");
		expect(url.searchParams.get("status")).toBe("running");
		expect(url.searchParams.get("q")).toBe("scan");
	});

	test("an operation is cancelled through its encoded cancel route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.admin.workers.cancelOperation("op/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/operations/op%2F1/cancel`, body: undefined }]);
	});

	test("all operations are cancelled through bulk-cancel with the options as the body", async () => {
		const { client, sent } = recordingClient({ success: true, cancelled: 0 });

		await client.admin.workers.bulkCancelOperations({ dryRun: false });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/operations/bulk-cancel`, body: { dryRun: false } }]);
	});
});

describe("admin downloads", () => {
	test("listDownloadJobs sends its filters and projection and types the rows by fields", async () => {
		const { client, sent } = recordingClient({
			data: [{ id: "job-1", status: "pending" }],
			counts: { pending: 1, processing: 0, completed: 0, failed: 0, cancelled: 0 },
			page: 1,
			limit: 20,
			total: 1,
			totalPages: 1,
			hasMore: false,
		});

		const page = await client.admin.workers.listDownloadJobs({ status: "pending", fields: "id,status" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/downloads");
		expect(url.searchParams.get("status")).toBe("pending");
		expect(url.searchParams.get("fields")).toBe("id,status");
		expectTypeOf(page.data).toEqualTypeOf<Array<{ id: string; status: DownloadStatus }>>();
		expect(page.counts.pending).toBe(1);
	});

	test("a download job is deleted through its encoded route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.workers.deleteDownloadJob("job/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/downloads/job%2F1`, body: undefined }]);
	});

	test("the downloads auto-delete preview is read from its route", async () => {
		const { client, sent } = recordingClient({ count: 3, retentionDays: 30 });

		const preview = await client.admin.workers.getDownloadsAutoDeletePreview();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/downloads/auto-delete`, body: undefined }]);
		expect(preview.count).toBe(3);
	});
});
