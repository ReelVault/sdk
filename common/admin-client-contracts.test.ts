import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { AdminAuditExportQuerySchema, OrphanSidecarsQuerySchema } from "./admin-client-contracts";
import { AdminLogsQuerySchema } from "./admin-queries";
import { PlaylistItemsQuerySchema } from "./playlists";

const iso = "2026-01-01T00:00:00.000Z";

describe("wide admin query contracts", () => {
	test("the audit export keeps wide strings while documenting the server's caps", () => {
		expect(
			Value.Check(AdminAuditExportQuerySchema, {
				action: "update",
				resourceType: "x".repeat(101),
				actorUserId: "u".repeat(129),
				ipAddress: "1".repeat(46),
				requestId: "r".repeat(129),
				q: "q".repeat(201),
				from: iso,
				to: iso,
				format: "jsonl",
			}),
		).toBe(true);
		expect(Value.Check(AdminAuditExportQuerySchema, { action: "export" })).toBe(false);
		expect(Value.Check(AdminAuditExportQuerySchema, { format: "xml" })).toBe(false);
	});

	test("orphan sidecars keeps wide filter strings and its convert-to-number page bounds", () => {
		expect(Value.Check(OrphanSidecarsQuerySchema, { page: "1", limit: "200" })).toBe(true);
		expect(OrphanSidecarsQuerySchema.properties.limit.maximum).toBe(200);
		expect(
			Value.Check(OrphanSidecarsQuerySchema, {
				libraryId: "lib-".padEnd(129, "x"),
				q: "q".repeat(201),
				fields: "f".repeat(2049),
				type: "subtitle",
				sortBy: "size",
				sortOrder: "desc",
			}),
		).toBe(true);
		expect(Value.Check(OrphanSidecarsQuerySchema, { type: "video" })).toBe(false);
	});

	test("admin logs keeps level and module wide while bounding paging, search and exclude", () => {
		expect(Value.Check(AdminLogsQuerySchema, { level: "trace,debug,errors", module: "m".repeat(300) })).toBe(true);
		expect(Value.Check(AdminLogsQuerySchema, { q: "q".repeat(201) })).toBe(false);
		expect(Value.Check(AdminLogsQuerySchema, { exclude: Array.from({ length: 11 }, (_, index) => `l${index}`) })).toBe(false);
	});

	test("playlist items accepts comma-separated id lists while the server caps each filter at 500 values", () => {
		const ids = Array.from({ length: 501 }, (_, index) => `id-${index}`).join(",");

		expect(Value.Check(PlaylistItemsQuerySchema, { libraryIds: ids, genreIds: ids })).toBe(true);
		expect(Value.Check(PlaylistItemsQuerySchema, { q: "q".repeat(201) })).toBe(false);
	});
});
