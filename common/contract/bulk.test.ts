import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { t } from "../schema-t";
import {
	type BulkItemResult,
	BulkItemResultSchema,
	BulkItemResultSchemaWith,
	type BulkRequest,
	BulkRequestSchema,
	type BulkResult,
	BulkResultSchema,
	BulkResultSchemaWith,
	BulkStatusSchema,
} from "./bulk";

describe("bulk request", () => {
	test("takes the listed ids or all:true, and nothing else", () => {
		const byIds: BulkRequest = { ids: ["title-1", "title-2"] };
		const all: BulkRequest = { all: true };

		expect(Value.Check(BulkRequestSchema, byIds)).toBe(true);
		expect(Value.Check(BulkRequestSchema, all)).toBe(true);
		expect(Value.Check(BulkRequestSchema, { ids: [] })).toBe(false);
		expect(Value.Check(BulkRequestSchema, { all: false })).toBe(false);
		expect(Value.Check(BulkRequestSchema, {})).toBe(false);
	});
});

describe("bulk result", () => {
	const result: BulkResult = {
		dryRun: true,
		summary: { ok: 1, failed: 1, skipped: 1 },
		results: [
			{ id: "title-1", status: "wouldApply" },
			{ id: "title-2", status: "error", code: "validation.failed" },
			{ id: "title-3", status: "skipped" },
		],
	};

	test("every status is one of ok, error, skipped or wouldApply", () => {
		for (const status of ["ok", "error", "skipped", "wouldApply"] as const) {
			expect(Value.Check(BulkStatusSchema, status)).toBe(true);
		}

		expect(Value.Check(BulkStatusSchema, "revoked")).toBe(false);
		expect(Value.Check(BulkItemResultSchema, { id: "title-1", status: "ok" })).toBe(true);
		expect(Value.Check(BulkItemResultSchema, { id: "title-1", ok: true })).toBe(false);
	});

	test("the envelope carries dryRun, the summary counts and one result per id", () => {
		expect(Value.Check(BulkResultSchema, result)).toBe(true);

		const { dryRun: _omitted, ...withoutDryRun } = result;
		expect(Value.Check(BulkResultSchema, withoutDryRun)).toBe(false);
		expect(Value.Check(BulkResultSchema, { ...result, summary: { ok: -1, failed: 0, skipped: 0 } })).toBe(false);
	});

	test("an item extension rides on the item inside the shared envelope", () => {
		const ItemSchema = BulkItemResultSchemaWith({ detail: t.Optional(t.String()) }, "BulkTestItem");
		const ResultSchema = BulkResultSchemaWith(ItemSchema, { label: t.String() }, "BulkTestResult");
		const item: BulkItemResult & { detail?: string } = { id: "title-1", status: "error", code: "validation.failed", detail: "nope" };

		expect(Value.Check(ResultSchema, { dryRun: false, summary: { ok: 0, failed: 1, skipped: 0 }, label: "L", results: [item] })).toBe(true);
		expect(Value.Check(ResultSchema, { dryRun: false, summary: { ok: 0, failed: 1, skipped: 0 }, results: [item] })).toBe(false);
	});
});
