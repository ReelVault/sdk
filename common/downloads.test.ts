import { describe, expect, expectTypeOf, test } from "bun:test";

import type { TLiteral } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import { BulkResultSchema } from "./contract/bulk";
import {
	AdminDownloadStatusCountsSchema,
	AutoDeletePreviewSchema,
	BulkDownloadsBodySchema,
	DOWNLOAD_STATUSES,
	DownloadPlanQuerySchema,
	DownloadsListItemSchema,
	DownloadsListQuerySchema,
	DownloadsListResponseSchema,
	type DownloadStatus,
	DownloadStatusSchema,
	PinDownloadBodySchema,
	PinDownloadResultSchema,
	SmartDownloadBodySchema,
	SmartDownloadPlanSchema,
	SmartDownloadQueueResponseSchema,
} from "./downloads";
import { DOWNLOAD_STATUSES as DOWNLOAD_STATUSES_BARREL } from "./index";

/** The job row the server composes with its pin and display columns in `GET /downloads`. */
const job = {
	id: "job-1",
	mediaFileId: "file-1",
	metadataId: "meta-1",
	quality: "1080p-high",
	status: "completed",
	progressPercent: 100,
	sizeBytes: 1024,
	fileName: "movie.mp4",
	downloadUrl: "/v1/downloads/job-1/file",
	errorCode: null,
	createdAt: "2026-11-29T00:00:00.000Z",
	updatedAt: "2026-11-29T00:01:00.000Z",
};

const item = {
	...job,
	pinned: true,
	type: "movie",
	mediaType: null,
	title: "Solaris",
	seasonNumber: null,
	episodeNumber: null,
	episodeTitle: null,
};

const list = {
	page: 2,
	limit: 25,
	total: 40,
	totalPages: 2,
	hasMore: false,
	data: [item],
	quota: { usedBytes: 1024, maxBytes: 4096 },
};

describe("download statuses", () => {
	test("the runtime array holds exactly the lifecycle in order, without duplicates, and rides the common barrel", () => {
		expect([...DOWNLOAD_STATUSES]).toEqual(["pending", "processing", "completed", "failed", "cancelled"]);
		expect(new Set(DOWNLOAD_STATUSES).size).toBe(DOWNLOAD_STATUSES.length);
		expect(DOWNLOAD_STATUSES_BARREL).toBe(DOWNLOAD_STATUSES);
	});

	test("the schema is a literal tuple union matching the runtime array, not an array-mapped union", () => {
		const literalValues = (schema: { anyOf: Array<{ const: string }> }): string[] => schema.anyOf.map((entry) => entry.const);

		expect(literalValues(DownloadStatusSchema)).toEqual([...DOWNLOAD_STATUSES]);
		expect(DownloadStatusSchema.$id).toBe("DownloadStatus");
		expectTypeOf<typeof DownloadStatusSchema.static>().toEqualTypeOf<DownloadStatus>();
		expectTypeOf<(typeof DownloadStatusSchema)["anyOf"]>().toEqualTypeOf<
			[TLiteral<"pending">, TLiteral<"processing">, TLiteral<"completed">, TLiteral<"failed">, TLiteral<"cancelled">]
		>();
	});

	test("the admin status counts carry exactly the download statuses as keys, in order", () => {
		expect(Object.keys(AdminDownloadStatusCountsSchema.properties)).toEqual([...DOWNLOAD_STATUSES]);

		const counts: Record<string, number> = {};
		for (const status of DOWNLOAD_STATUSES) counts[status] = 1;
		expect(Value.Check(AdminDownloadStatusCountsSchema, counts)).toBe(true);
		expect(Value.Check(AdminDownloadStatusCountsSchema, { pending: 0, processing: 0, completed: 0, failed: 0 })).toBe(false);
	});

	test("the DownloadStatus type is the array's element union and the schema accepts only its values", () => {
		const statuses: readonly DownloadStatus[] = DOWNLOAD_STATUSES;
		for (const status of statuses) {
			expect(Value.Check(DownloadStatusSchema, status)).toBe(true);
		}
		expect(Value.Check(DownloadStatusSchema, "all")).toBe(false);
		expect(Value.Check(DownloadStatusSchema, "")).toBe(false);
		expect(Value.Check(DownloadStatusSchema, "queued")).toBe(false);
	});
});

describe("downloads list contracts", () => {
	test("accepts a server-shaped list item and response", () => {
		expect(Value.Check(DownloadsListItemSchema, item)).toBe(true);
		expect(Value.Check(DownloadsListResponseSchema, list)).toBe(true);
	});

	test("accepts the core job row without pin and display fields and rejects an out-of-range page", () => {
		expect(Value.Check(DownloadsListItemSchema, job)).toBe(true);
		expect(Value.Check(DownloadsListResponseSchema, { ...list, page: 0 })).toBe(false);
		expect(Value.Check(DownloadsListResponseSchema, { ...list, limit: 101 })).toBe(false);
	});

	test("accepts the server's filters and rejects unknown or empty values", () => {
		expect(
			Value.Check(DownloadsListQuerySchema, {
				page: 2,
				limit: 25,
				status: "completed",
				type: "series",
				sortBy: "fileName",
				sortOrder: "desc",
				q: "solaris",
			}),
		).toBe(true);
		expect(Value.Check(DownloadsListQuerySchema, { status: "all" })).toBe(false);
		expect(Value.Check(DownloadsListQuerySchema, { page: 0 })).toBe(false);
		expect(Value.Check(DownloadsListQuerySchema, { q: "" })).toBe(false);
		expect(Value.Check(DownloadsListQuerySchema, { q: "x".repeat(201) })).toBe(false);
	});
});

describe("download mutation contracts", () => {
	test("bulk body and response carry one outcome per job", () => {
		expect(Value.Check(BulkDownloadsBodySchema, { ids: ["job-1", "job-2"] })).toBe(true);
		expect(
			Value.Check(BulkResultSchema, {
				dryRun: false,
				summary: { ok: 1, failed: 1, skipped: 0 },
				results: [
					{ id: "job-1", status: "ok" },
					{ id: "job-2", status: "error", code: "download.not_found" },
				],
			}),
		).toBe(true);
		expect(Value.Check(BulkDownloadsBodySchema, { ids: "job-1" })).toBe(false);
		expect(Value.Check(BulkDownloadsBodySchema, { ids: [""] })).toBe(false);
		// No schema bound on the count: the server owns the 50-id limit and answers
		// `downloads.bulk_too_many`, which must stay reachable over HTTP.
		expect(Value.Check(BulkDownloadsBodySchema, { ids: Array.from({ length: 51 }, (_, i) => `job-${i}`) })).toBe(true);
	});

	test("pin body and result keep the literal success flag", () => {
		expect(Value.Check(PinDownloadBodySchema, { pinned: false })).toBe(true);
		expect(Value.Check(PinDownloadResultSchema, { success: true, pinned: false })).toBe(true);
		expect(Value.Check(PinDownloadResultSchema, { success: false, pinned: false })).toBe(false);
		expect(Value.Check(PinDownloadBodySchema, { pinned: "false" })).toBe(false);
	});

	test("auto-delete preview bounds retention to one year", () => {
		expect(Value.Check(AutoDeletePreviewSchema, { count: 0, retentionDays: 365 })).toBe(true);
		expect(Value.Check(AutoDeletePreviewSchema, { count: -1, retentionDays: 30 })).toBe(false);
		expect(Value.Check(AutoDeletePreviewSchema, { count: 1, retentionDays: 366 })).toBe(false);
	});
});

describe("smart download contracts", () => {
	const plan = {
		metadataId: "meta-1",
		total: 12,
		downloaded: 2,
		remaining: 10,
		progress: "2/12",
		queue: [{ episodeId: "ep-3", mediaFileId: "file-3", seasonNumber: 1, episodeNumber: 3 }],
	};

	test("accepts a plan and a queued result from the server", () => {
		expect(Value.Check(SmartDownloadPlanSchema, plan)).toBe(true);
		expect(
			Value.Check(SmartDownloadQueueResponseSchema, {
				plan,
				dryRun: false,
				summary: { ok: 1, failed: 0, skipped: 0 },
				results: [{ id: "ep-3", status: "ok" }],
			}),
		).toBe(true);
	});

	test("rejects a queue entry without its identifiers", () => {
		expect(Value.Check(SmartDownloadPlanSchema, { ...plan, queue: [{ episodeId: "ep-3" }] })).toBe(false);
	});

	test("bounds the plan query count to 1..20 and requires the series id", () => {
		expect(Value.Check(DownloadPlanQuerySchema, { metadataId: "meta-1" })).toBe(true);
		expect(Value.Check(DownloadPlanQuerySchema, { metadataId: "meta-1", count: 20 })).toBe(true);
		expect(Value.Check(DownloadPlanQuerySchema, { metadataId: "meta-1", count: 0 })).toBe(false);
		expect(Value.Check(DownloadPlanQuerySchema, { metadataId: "meta-1", count: 21 })).toBe(false);
		expect(Value.Check(DownloadPlanQuerySchema, { count: 5 })).toBe(false);
		expect(Value.Check(DownloadPlanQuerySchema, { metadataId: "", count: 5 })).toBe(false);
	});

	test("caps the bounded queue window of the next-episodes scope", () => {
		expect(Value.Check(SmartDownloadBodySchema, { scope: "next-episodes", metadataId: "m1", limit: 20, dryRun: true })).toBe(true);
		expect(Value.Check(SmartDownloadBodySchema, { scope: "next-episodes", metadataId: "m1", limit: 21 })).toBe(false);
		expect(Value.Check(SmartDownloadBodySchema, { scope: "next-episodes", metadataId: "meta-1", quality: "720p-mobile", limit: 5 })).toBe(
			true,
		);
		expect(Value.Check(SmartDownloadBodySchema, { scope: "next-episodes", metadataId: "", limit: 5 })).toBe(false);
		expect(Value.Check(SmartDownloadBodySchema, { scope: "next-episodes", metadataId: "meta-1", limit: 0 })).toBe(false);
	});
});
