import { describe, expect, expectTypeOf, test } from "bun:test";

import type { TLiteral } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import type { AdminClient } from "../client/resources/admin";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { AdminAuditEntry, AdminUser } from "./admin";
import {
	type AdminAuditQuery,
	AdminAuditQuerySchema,
	type AdminDownloadJobsQuery,
	AdminDownloadJobsQuerySchema,
	type AdminLogsQuery,
	AdminLogsQuerySchema,
	type AdminUsersQuery,
	AdminUsersQuerySchema,
	type AdminWorkerJobsQuery,
	AdminWorkerJobsQuerySchema,
} from "./admin-queries";
import { DOWNLOAD_STATUSES, type DownloadStatus } from "./downloads";
import { WORKER_JOB_STATES, type WorkerJob } from "./workers";

/** WP A4b: every literal below is also a compile-time check via `check-types`. */

const iso = "2026-01-01T00:00:00.000Z";

type Assert<Condition extends true> = Condition;
type Rejects<From, To> = IsAssignable<From, To> extends true ? false : true;

const sortOrders: Array<NonNullable<AdminUsersQuery["sortOrder"]>> = ["asc", "desc"];

describe("admin users query", () => {
	const full: AdminUsersQuery = {
		q: "ada",
		role: "admin",
		status: "active",
		page: 1,
		limit: 24,
		fields: "id,name,role,lastActiveAt",
		sortBy: "name",
		sortOrder: "asc",
		createdFrom: iso,
		createdTo: iso,
		lastActiveFrom: iso,
		lastActiveTo: iso,
	};

	test("the public type and the schema carry the same keys", () => {
		expect(Value.Check(AdminUsersQuerySchema, full)).toBe(true);
	});

	test("enum filters are literal tuples preserving the concrete query literals", () => {
		expectTypeOf<(typeof AdminUsersQuerySchema.properties.role)["anyOf"]>().toEqualTypeOf<[TLiteral<"admin">, TLiteral<"user">]>();
		expectTypeOf<(typeof AdminUsersQuerySchema.properties.status)["anyOf"]>().toEqualTypeOf<[TLiteral<"active">, TLiteral<"blocked">]>();
		expectTypeOf<NonNullable<AdminUsersQuery["role"]>>().toEqualTypeOf<"admin" | "user">();
		expectTypeOf<NonNullable<AdminUsersQuery["status"]>>().toEqualTypeOf<"active" | "blocked">();
		expectTypeOf<NonNullable<AdminUsersQuery["sortBy"]>>().toEqualTypeOf<"name" | "createdAt" | "lastActiveAt">();
	});

	test("every role, status, sort key and sort order is accepted", () => {
		const roles: Array<NonNullable<AdminUsersQuery["role"]>> = ["admin", "user"];
		const statuses: Array<NonNullable<AdminUsersQuery["status"]>> = ["active", "blocked"];
		const sortBy: Array<NonNullable<AdminUsersQuery["sortBy"]>> = ["name", "createdAt", "lastActiveAt"];

		for (const role of roles) {
			const onDto: AdminUser["role"] = role;

			expect(Value.Check(AdminUsersQuerySchema, { role })).toBe(true);
			expect(onDto).toBe(role);
		}
		for (const status of statuses) {
			expect(Value.Check(AdminUsersQuerySchema, { status })).toBe(true);
		}
		for (const key of sortBy) {
			expect(Value.Check(AdminUsersQuerySchema, { sortBy: key, sortOrder: "desc" })).toBe(true);
		}
		for (const order of sortOrders) {
			expect(Value.Check(AdminUsersQuerySchema, { sortOrder: order })).toBe(true);
		}
	});

	test("date bounds and field projection are bounded ISO/query values", () => {
		expect(Value.Check(AdminUsersQuerySchema, { createdFrom: iso, createdTo: iso })).toBe(true);
		expect(Value.Check(AdminUsersQuerySchema, { lastActiveFrom: iso, lastActiveTo: iso })).toBe(true);
		expect(Value.Check(AdminUsersQuerySchema, { fields: "id,name" })).toBe(true);
		expect(Value.Check(AdminUsersQuerySchema, { createdFrom: "yesterday" })).toBe(false);
		expect(Value.Check(AdminUsersQuerySchema, { lastActiveTo: 1_767_225_600_000 })).toBe(false);
		expect(Value.Check(AdminUsersQuerySchema, { fields: "x".repeat(2049) })).toBe(false);
	});

	test("unknown enum values and invalid paging are refused", () => {
		expect(Value.Check(AdminUsersQuerySchema, { role: "superuser" })).toBe(false);
		expect(Value.Check(AdminUsersQuerySchema, { status: "banned" })).toBe(false);
		expect(Value.Check(AdminUsersQuerySchema, { sortBy: "email" })).toBe(false);
		expect(Value.Check(AdminUsersQuerySchema, { page: 0 })).toBe(false);
	});
});

describe("admin worker jobs query", () => {
	const full: AdminWorkerJobsQuery = {
		workerId: "scanner",
		status: "running",
		q: "library",
		page: 2,
		limit: 50,
		fields: "id,status,workerId",
		sortBy: "createdAt",
		sortOrder: "desc",
		createdFrom: iso,
		createdTo: iso,
	};

	test("the public type and the schema carry the same keys", () => {
		expect(Value.Check(AdminWorkerJobsQuerySchema, full)).toBe(true);
	});

	test("every job status, sort key and sort order is accepted", () => {
		const statuses: Array<NonNullable<AdminWorkerJobsQuery["status"]>> = [...WORKER_JOB_STATES];
		const sortBy: Array<NonNullable<AdminWorkerJobsQuery["sortBy"]>> = ["createdAt", "updatedAt", "status"];

		for (const status of statuses) {
			const onDto: WorkerJob["status"] = status;

			expect(Value.Check(AdminWorkerJobsQuerySchema, { status })).toBe(true);
			expect(onDto).toBe(status);
		}
		for (const key of sortBy) {
			expect(Value.Check(AdminWorkerJobsQuerySchema, { sortBy: key })).toBe(true);
		}
		for (const order of sortOrders) {
			expect(Value.Check(AdminWorkerJobsQuerySchema, { sortOrder: order })).toBe(true);
		}
	});

	test("worker ids accept the bounded IdList forms and creation dates are ISO", () => {
		expect(Value.Check(AdminWorkerJobsQuerySchema, { workerId: ["scanner", "metadata"] })).toBe(true);
		expect(Value.Check(AdminWorkerJobsQuerySchema, { workerId: "scanner,metadata" })).toBe(true);
		expect(Value.Check(AdminWorkerJobsQuerySchema, { workerId: Array.from({ length: 51 }, () => "w") })).toBe(false);
		expect(Value.Check(AdminWorkerJobsQuerySchema, { createdFrom: iso, createdTo: iso })).toBe(true);
		expect(Value.Check(AdminWorkerJobsQuerySchema, { createdTo: "yesterday" })).toBe(false);
		expect(Value.Check(AdminWorkerJobsQuerySchema, { fields: "x".repeat(2049) })).toBe(false);
	});

	test("unknown status and sort keys are refused", () => {
		expect(Value.Check(AdminWorkerJobsQuerySchema, { status: "active" })).toBe(false);
		expect(Value.Check(AdminWorkerJobsQuerySchema, { sortBy: "priority" })).toBe(false);
	});
});

describe("admin audit query", () => {
	const full: AdminAuditQuery = {
		q: "user",
		action: "update",
		resourceType: "user",
		actorUserId: "admin-1",
		from: iso,
		to: iso,
		fields: "id,action,actorUserId",
		sortBy: "createdAt",
		sortOrder: "desc",
	};

	test("the public type and the schema carry the same keys", () => {
		expect(Value.Check(AdminAuditQuerySchema, full)).toBe(true);
	});

	test("every audit action and the single sort key are accepted", () => {
		const actions: Array<NonNullable<AdminAuditQuery["action"]>> = ["create", "update", "delete"];

		for (const action of actions) {
			const onDto: AdminAuditEntry["action"] = action;

			expect(Value.Check(AdminAuditQuerySchema, { action })).toBe(true);
			expect(onDto).toBe(action);
		}
		for (const order of sortOrders) {
			expect(Value.Check(AdminAuditQuerySchema, { sortBy: "createdAt", sortOrder: order })).toBe(true);
		}
	});

	test("date bounds, actor ids and fields are bounded", () => {
		expect(Value.Check(AdminAuditQuerySchema, { from: iso, to: iso })).toBe(true);
		expect(Value.Check(AdminAuditQuerySchema, { actorUserId: ["admin-1", "admin-2"] })).toBe(true);
		expect(Value.Check(AdminAuditQuerySchema, { fields: "id,summary" })).toBe(true);
		expect(Value.Check(AdminAuditQuerySchema, { from: "yesterday" })).toBe(false);
		expect(Value.Check(AdminAuditQuerySchema, { to: 1_767_225_600_000 })).toBe(false);
		expect(Value.Check(AdminAuditQuerySchema, { fields: "x".repeat(2049) })).toBe(false);
	});

	test("unknown action and sort keys are refused", () => {
		expect(Value.Check(AdminAuditQuerySchema, { action: "export" })).toBe(false);
		expect(Value.Check(AdminAuditQuerySchema, { sortBy: "actorUserId" })).toBe(false);
	});
});

describe("admin logs query", () => {
	const full: AdminLogsQuery = {
		fileId: "server",
		level: "error",
		q: "timeout",
		module: "auth",
		exclude: "debug,trace",
		from: iso,
		to: iso,
		page: 1,
		limit: 100,
		fields: "timestamp,levelName,msg",
	};

	test("the public type and the schema carry the same keys", () => {
		expect(Value.Check(AdminLogsQuerySchema, full)).toBe(true);
	});

	test("date bounds, file ids, exclusions and fields are bounded", () => {
		expect(Value.Check(AdminLogsQuerySchema, { fileId: ["server", "ffmpeg"] })).toBe(true);
		expect(Value.Check(AdminLogsQuerySchema, { exclude: ["debug", "trace"] })).toBe(true);
		expect(Value.Check(AdminLogsQuerySchema, { from: iso, to: iso, fields: "msg" })).toBe(true);
		expect(Value.Check(AdminLogsQuerySchema, { from: "yesterday" })).toBe(false);
		expect(Value.Check(AdminLogsQuerySchema, { exclude: Array.from({ length: 11 }, () => "level") })).toBe(false);
		expect(Value.Check(AdminLogsQuerySchema, { fields: "x".repeat(2049) })).toBe(false);
	});
});

describe("admin download jobs query", () => {
	const full: AdminDownloadJobsQuery = {
		status: "completed",
		q: "movie.mkv",
		profileId: "profile-1",
		from: iso,
		to: iso,
		page: 1,
		limit: 24,
		fields: "id,status,fileName",
		sortBy: "updatedAt",
		sortOrder: "asc",
	};

	test("the public type and the schema carry the same keys", () => {
		expect(Value.Check(AdminDownloadJobsQuerySchema, full)).toBe(true);
	});

	test("every download status, sort key and sort order is accepted", () => {
		const statuses: Array<NonNullable<AdminDownloadJobsQuery["status"]>> = [...DOWNLOAD_STATUSES];
		const sortBy: Array<NonNullable<AdminDownloadJobsQuery["sortBy"]>> = ["createdAt", "updatedAt", "status"];

		for (const status of statuses) {
			const onDto: DownloadStatus = status;

			expect(Value.Check(AdminDownloadJobsQuerySchema, { status })).toBe(true);
			expect(onDto).toBe(status);
		}
		for (const key of sortBy) {
			expect(Value.Check(AdminDownloadJobsQuerySchema, { sortBy: key })).toBe(true);
		}
		for (const order of sortOrders) {
			expect(Value.Check(AdminDownloadJobsQuerySchema, { sortOrder: order })).toBe(true);
		}
	});

	test("date bounds, profile ids and fields are bounded", () => {
		expect(Value.Check(AdminDownloadJobsQuerySchema, { from: iso, to: iso })).toBe(true);
		expect(Value.Check(AdminDownloadJobsQuerySchema, { profileId: ["profile-1", "profile-2"] })).toBe(true);
		expect(Value.Check(AdminDownloadJobsQuerySchema, { fields: "id,status" })).toBe(true);
		expect(Value.Check(AdminDownloadJobsQuerySchema, { from: "yesterday" })).toBe(false);
		expect(Value.Check(AdminDownloadJobsQuerySchema, { fields: "x".repeat(2049) })).toBe(false);
	});

	test("unknown status and sort keys are refused", () => {
		expect(Value.Check(AdminDownloadJobsQuerySchema, { status: "running" })).toBe(false);
		expect(Value.Check(AdminDownloadJobsQuerySchema, { sortBy: "quality" })).toBe(false);
	});
});

/**
 * Compile-time query-shape probes. `bun run check-types` fails when a rejected
 * shape becomes assignable or a legacy inline query stops fitting a client method.
 */
type UsersQueryParam = NonNullable<Parameters<AdminClient["users"]["list"]>[0]>;
type WorkerJobsQueryParam = NonNullable<Parameters<AdminClient["workers"]["listJobs"]>[0]>;
type LogsQueryParam = NonNullable<Parameters<AdminClient["logs"]["list"]>[0]>;
type AuditQueryParam = NonNullable<Parameters<AdminClient["logs"]["listAudit"]>[0]>;
type DownloadJobsQueryParam = NonNullable<Parameters<AdminClient["workers"]["listDownloadJobs"]>[0]>;

const _rejectedQueryProbes: [
	Assert<Rejects<{ sortBy: "unknown" }, AdminUsersQuery>>,
	Assert<Rejects<{ sortBy: "unknown" }, AdminWorkerJobsQuery>>,
	Assert<Rejects<{ sortBy: "unknown" }, AdminAuditQuery>>,
	Assert<Rejects<{ sortBy: "unknown" }, AdminDownloadJobsQuery>>,
	Assert<Rejects<{ status: "banned" }, AdminUsersQuery>>,
	Assert<Rejects<{ status: "active" }, AdminWorkerJobsQuery>>,
	Assert<Rejects<{ status: "running" }, AdminDownloadJobsQuery>>,
] = [true, true, true, true, true, true, true];

const _legacyQueryProbes: [
	Assert<
		IsAssignable<
			{
				q?: string | undefined;
				role?: "admin" | "user" | undefined;
				status?: "active" | "blocked" | undefined;
				page?: number | undefined;
				limit?: number | undefined;
			},
			UsersQueryParam
		>
	>,
	Assert<
		IsAssignable<
			{
				page?: number | undefined;
				limit?: number | undefined;
				workerId?: string | undefined;
				status?: "pending" | "running" | "completed" | "failed" | "cancelled" | undefined;
			},
			WorkerJobsQueryParam
		>
	>,
	Assert<
		IsAssignable<
			{
				fileId?: string;
				level?: string;
				q?: string;
				module?: string;
				exclude?: string;
				from?: string;
				to?: string;
				limit?: number;
				page?: number;
			},
			LogsQueryParam
		>
	>,
	Assert<
		IsAssignable<
			{
				page?: number | undefined;
				limit?: number | undefined;
				action?: "create" | "update" | "delete" | undefined;
				resourceType?: string | undefined;
				actorUserId?: string | undefined;
				ipAddress?: string | undefined;
				requestId?: string | undefined;
				q?: string | undefined;
				from?: string | undefined;
				to?: string | undefined;
			},
			AuditQueryParam
		>
	>,
	Assert<
		IsAssignable<
			{
				page?: number | undefined;
				limit?: number | undefined;
				status?: "pending" | "processing" | "completed" | "failed" | "cancelled" | undefined;
			},
			DownloadJobsQueryParam
		>
	>,
] = [true, true, true, true, true];
