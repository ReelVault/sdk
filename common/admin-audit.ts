import type { SelectFields } from "./contract/fields";
import { PaginationMetaSchema } from "./contract/pagination";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const AdminAuditActionSchema = t.Union([t.Literal("create"), t.Literal("update"), t.Literal("delete")], { $id: "AdminAuditAction" });

export const AdminAuditEntrySchema = t.Object(
	{
		id: t.String(),
		actorUserId: t.Nullable(t.String()),
		action: AdminAuditActionSchema,
		resourceType: t.String(),
		resourceId: t.Nullable(t.String()),
		resourceName: t.Nullable(t.String()),
		summary: t.Nullable(t.String()),
		before: t.Nullable(t.Unknown()),
		after: t.Nullable(t.Unknown()),
		requestId: t.Nullable(t.String()),
		ipAddress: t.Nullable(t.String()),
		userAgent: t.Nullable(t.String()),
		createdAt: WireTimestamp,
	},
	{ $id: "AdminAuditEntry" },
);

export type AdminAuditEntry = typeof AdminAuditEntrySchema.static;

export const AdminAuditPageSchema = t.Object(
	{
		...PaginationMetaSchema.properties,
		data: t.Array(AdminAuditEntrySchema),
	},
	{ $id: "AdminAuditPage" },
);

/** A `GET /admin/audit` page with the caller's field projection applied to each row. */
export type AdminAuditPage<F extends string = string> = Omit<typeof AdminAuditPageSchema.static, "data"> & {
	data: Array<SelectFields<AdminAuditEntry, F>>;
};

/** Activity of one administrator for the audit filters; `actorUserId` is null for entries without an actor. */
export const AdminAuditActorSummarySchema = t.Object(
	{
		actorUserId: t.Nullable(t.String()),
		name: t.Nullable(t.String()),
		total: t.Integer({ minimum: 0 }),
		creates: t.Integer({ minimum: 0 }),
		updates: t.Integer({ minimum: 0 }),
		deletes: t.Integer({ minimum: 0 }),
		lastAt: t.Nullable(WireTimestamp),
	},
	{ $id: "AdminAuditActorSummary" },
);

export type AdminAuditActorSummary = typeof AdminAuditActorSummarySchema.static;

export const AdminAuditSummarySchema = t.Object(
	{
		total: t.Integer({ minimum: 0 }),
		actors: t.Array(AdminAuditActorSummarySchema),
	},
	{ $id: "AdminAuditSummary" },
);

export type AdminAuditSummary = typeof AdminAuditSummarySchema.static;
export const AdminAuditOptionsActorsItemSchema = t.Object(
	{ actorUserId: t.String(), name: t.Nullable(t.String()) },
	{ $id: "AdminAuditOptionsActorsItem" },
);

export type AdminAuditOptionsActorsItem = typeof AdminAuditOptionsActorsItemSchema.static;

/** Values for the audit filter dropdowns: the resource types in the log and the administrators who wrote entries. */
export const AdminAuditOptionsSchema = t.Object(
	{
		resourceTypes: t.Array(t.String()),
		actors: t.Array(AdminAuditOptionsActorsItemSchema),
	},
	{ $id: "AdminAuditOptions" },
);

export type AdminAuditOptions = typeof AdminAuditOptionsSchema.static;
