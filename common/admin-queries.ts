import { ACCOUNT_ROLES } from "./auth-user";
import type { FieldsQuery } from "./contract/fields";
import { DateRangeSchema, EnumFilterSchema, FieldsQuerySchema, IdListSchema, NameListSchema, SearchQuerySchema } from "./contract/filters";
import { PaginationQuerySchema } from "./contract/pagination";
import { SortQuerySchema } from "./contract/sorting";
import { DOWNLOAD_STATUSES } from "./downloads";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";
import { WORKER_JOB_STATES } from "./workers";

/**
 * Query contracts for the admin list routes. Each exported type is derived
 * from its schema so the client type and the validatable contract cannot
 * drift. They are additive: existing callers keep sending the same keys, and
 * the new filters/sorts/projections are all optional.
 *
 * Shared controls come from the 1.4.0 primitives: offset paging, `fields`,
 * `q`, `sortOrder`, ISO 8601 date bounds and bounded id/name lists.
 */

export const CreatedAtBoundsSchema = t.Object(
	{
		createdFrom: t.Optional(WireTimestamp),
		createdTo: t.Optional(WireTimestamp),
	},
	{ $id: "CreatedAtBounds" },
);

export const LastActiveBoundsSchema = t.Object(
	{
		lastActiveFrom: t.Optional(WireTimestamp),
		lastActiveTo: t.Optional(WireTimestamp),
	},
	{ $id: "LastActiveBounds" },
);

/**
 * Every query key is optional and accepts an explicit `undefined`, matching
 * the signatures the client already exposes under `exactOptionalPropertyTypes`.
 */
type AdminQuery<T> = { [Key in keyof T]?: Exclude<T[Key], undefined> | undefined };

/** `GET /admin/users` — user search, role/status filters and sorting. */
export const AdminUsersQuerySchema = t.Composite(
	[
		PaginationQuerySchema,
		FieldsQuerySchema,
		SearchQuerySchema,
		SortQuerySchema,
		t.Object({
			role: t.Optional(EnumFilterSchema(ACCOUNT_ROLES)),
			status: t.Optional(EnumFilterSchema(["active", "blocked"])),
			sortBy: t.Optional(EnumFilterSchema(["name", "createdAt", "lastActiveAt"])),
		}),
		CreatedAtBoundsSchema,
		LastActiveBoundsSchema,
	],
	{ $id: "AdminUsersQuery" },
);

export type AdminUsersQuery<F extends string = string> = Omit<AdminQuery<typeof AdminUsersQuerySchema.static>, "fields"> & FieldsQuery<F>;

/** `GET /admin/jobs` — job queue filters across all workers. */
export const AdminWorkerJobsQuerySchema = t.Composite(
	[
		PaginationQuerySchema,
		FieldsQuerySchema,
		SearchQuerySchema,
		SortQuerySchema,
		t.Object({
			workerId: t.Optional(IdListSchema),
			status: t.Optional(EnumFilterSchema(WORKER_JOB_STATES)),
			sortBy: t.Optional(EnumFilterSchema(["createdAt", "updatedAt", "status"])),
		}),
		CreatedAtBoundsSchema,
	],
	{ $id: "AdminWorkerJobsQuery" },
);

export type AdminWorkerJobsQuery<F extends string = string> = Omit<AdminQuery<typeof AdminWorkerJobsQuerySchema.static>, "fields"> &
	FieldsQuery<F>;

/** `GET /admin/audit` — audit trail filters; paging stays on this route's own query. */
export const AdminAuditQuerySchema = t.Composite(
	[
		FieldsQuerySchema,
		SearchQuerySchema,
		DateRangeSchema,
		SortQuerySchema,
		t.Object({
			action: t.Optional(EnumFilterSchema(["create", "update", "delete"])),
			resourceType: t.Optional(t.String()),
			actorUserId: t.Optional(IdListSchema),
			sortBy: t.Optional(EnumFilterSchema(["createdAt"])),
		}),
	],
	{ $id: "AdminAuditQuery" },
);

export type AdminAuditQuery<F extends string = string> = Omit<AdminQuery<typeof AdminAuditQuerySchema.static>, "fields"> & FieldsQuery<F>;

/** `GET /admin/logs` — tail-window filters; `exclude` names levels to leave out. */
export const AdminLogsQuerySchema = t.Composite(
	[
		PaginationQuerySchema,
		FieldsQuerySchema,
		SearchQuerySchema,
		DateRangeSchema,
		t.Object({
			fileId: t.Optional(IdListSchema),
			level: t.Optional(t.String()),
			module: t.Optional(t.String()),
			exclude: t.Optional(NameListSchema),
		}),
	],
	{ $id: "AdminLogsQuery" },
);

export type AdminLogsQuery<F extends string = string> = Omit<AdminQuery<typeof AdminLogsQuerySchema.static>, "fields"> & FieldsQuery<F>;

/** `GET /admin/downloads/jobs` — download queue filters across every profile. */
export const AdminDownloadJobsQuerySchema = t.Composite(
	[
		PaginationQuerySchema,
		FieldsQuerySchema,
		SearchQuerySchema,
		DateRangeSchema,
		SortQuerySchema,
		t.Object({
			status: t.Optional(EnumFilterSchema(DOWNLOAD_STATUSES)),
			profileId: t.Optional(IdListSchema),
			sortBy: t.Optional(EnumFilterSchema(["createdAt", "updatedAt", "status"])),
		}),
	],
	{ $id: "AdminDownloadJobsQuery" },
);

export type AdminDownloadJobsQuery<F extends string = string> = Omit<AdminQuery<typeof AdminDownloadJobsQuerySchema.static>, "fields"> &
	FieldsQuery<F>;

export type CreatedAtBounds = typeof CreatedAtBoundsSchema.static;

export type LastActiveBounds = typeof LastActiveBoundsSchema.static;
