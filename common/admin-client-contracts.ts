import type { TSchema } from "@sinclair/typebox";

import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/**
 * Filters of the admin audit export; the server caps the export at 10 000 entries.
 * The schema keeps wide string types: the export route applies the server's
 * wire bounds (`AuditFilterFields`): `resourceType` up to 100 characters,
 * `actorUserId` up to 128, `ipAddress` up to 45, `requestId` up to 128, `q`
 * up to 200, and `from`/`to` as ISO 8601 date-time strings. The audit list
 * route caps `ipAddress` and `requestId` at the same lengths and takes
 * `actorUserId` as an `IdListSchema` value.
 */
export const AdminAuditExportQuerySchema = t.Object(
	{
		action: t.Optional(t.Union([t.Literal("create"), t.Literal("update"), t.Literal("delete")])),
		/** Resource type, up to 100 characters on the export route. */
		resourceType: t.Optional(t.String()),
		/** Actor user id, up to 128 characters on the export route. */
		actorUserId: t.Optional(t.String()),
		/** Client IP, up to 45 characters on the list and export routes. */
		ipAddress: t.Optional(t.String()),
		/** Request id, up to 128 characters on the list and export routes. */
		requestId: t.Optional(t.String()),
		/** Search text, up to 200 characters on the export and list routes. */
		q: t.Optional(t.String()),
		/** ISO 8601 date-time lower bound. */
		from: t.Optional(t.String()),
		/** ISO 8601 date-time upper bound. */
		to: t.Optional(t.String()),
		format: t.Optional(t.Union([t.Literal("csv"), t.Literal("jsonl")])),
	},
	{ $id: "AdminAuditExportQuery" },
);

export type AdminAuditExportQuery = typeof AdminAuditExportQuerySchema.static;

export const SidecarTypeSchema = t.Union([t.Literal("nfo"), t.Literal("subtitle"), t.Literal("artwork")], { $id: "SidecarType" });
export const OrphanSidecarLibrarySchema = t.Object({ id: t.String(), name: t.String() }, { $id: "OrphanSidecarLibrary" });

export type OrphanSidecarLibrary = typeof OrphanSidecarLibrarySchema.static;

/** One ReelVault-managed sidecar with no owning media file. */
export const OrphanSidecarSchema = t.Object(
	{
		path: t.String(),
		type: SidecarTypeSchema,
		size: t.Integer({ minimum: 0 }),
		modifiedAt: WireTimestamp,
		library: OrphanSidecarLibrarySchema,
		actions: t.Array(t.Union([t.Literal("delete"), t.Literal("move"), t.Literal("export")])),
	},
	{ $id: "OrphanSidecar" },
);

export type OrphanSidecar = typeof OrphanSidecarSchema.static;

/**
 * Query of the admin orphan-sidecar list and export. The server route applies
 * tighter wire bounds than this wide schema: `libraryId` up to 128 characters,
 * `q` up to 200, and `fields` up to 2048 via `FieldsSchema`; `limit` is capped
 * at 200 by this schema.
 */
export const OrphanSidecarsQuerySchema = t.Object(
	{
		page: t.Optional(t.IntegerString({ minimum: 1 })),
		limit: t.Optional(t.IntegerString({ minimum: 1, maximum: 200 })),
		/** Field projection, up to 2048 characters on the server route. */
		fields: t.Optional(t.String()),
		/** Library id, up to 128 characters on the server route. */
		libraryId: t.Optional(t.String()),
		type: t.Optional(SidecarTypeSchema),
		/** Search text, up to 200 characters on the server route. */
		q: t.Optional(t.String()),
		sortBy: t.Optional(t.Union([t.Literal("path"), t.Literal("type"), t.Literal("size"), t.Literal("modifiedAt"), t.Literal("library")])),
		sortOrder: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
	},
	{ $id: "OrphanSidecarsQuery" },
);

export type OrphanSidecarsQuery = typeof OrphanSidecarsQuerySchema.static;

export const SidecarRebuildBodySchema = t.Object(
	{
		libraryId: t.Optional(t.String()),
		metadataIds: t.Optional(t.Array(t.String())),
		noOverwrite: t.Optional(t.Boolean()),
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "SidecarRebuildBody" },
);

export type SidecarRebuildBody = typeof SidecarRebuildBodySchema.static;

export const SidecarRebuildResultSchema = t.Object(
	{
		titles: t.Integer(),
		written: t.Integer(),
		skipped: t.Integer(),
		failed: t.Integer(),
		missingMediaPathCount: t.Integer(),
		missingMediaPaths: t.Array(t.String()),
	},
	{ $id: "SidecarRebuildResult" },
);

export type SidecarRebuildResult = typeof SidecarRebuildResultSchema.static;

export const SidecarRebuildPreviewSchema = t.Object(
	{
		titleCount: t.Integer(),
		sidecarCount: t.Integer(),
		existingCount: t.Integer(),
		missingMediaPathCount: t.Integer(),
		missingMediaPaths: t.Array(t.String()),
	},
	{ $id: "SidecarRebuildPreview" },
);

export type SidecarRebuildPreview = typeof SidecarRebuildPreviewSchema.static;

export const ChecklistItemStatusSchema = t.Union([t.Literal("ok"), t.Literal("blocked")], { $id: "ChecklistItemStatus" });

export const PreMajorBackupDetailsSchema = t.Object(
	{
		lastVerifiedAt: t.Union([t.String(), t.Null()]),
		ageHours: t.Union([t.Integer(), t.Null()]),
		maxAgeHours: t.Integer(),
		validBackups: t.Integer(),
	},
	{ $id: "PreMajorBackupDetails" },
);

export type PreMajorBackupDetails = typeof PreMajorBackupDetailsSchema.static;

export const PreMajorCountDetailsSchema = t.Object({ count: t.Integer() }, { $id: "PreMajorCountDetails" });

export type PreMajorCountDetails = typeof PreMajorCountDetailsSchema.static;

export const PreMajorCountsDetailsSchema = t.Object(
	{
		libraries: t.Integer(),
		mediaFiles: t.Integer(),
		titles: t.Integer(),
	},
	{ $id: "PreMajorCountsDetails" },
);

export type PreMajorCountsDetails = typeof PreMajorCountsDetailsSchema.static;

export const PreMajorDiskSpaceDetailsSchema = t.Object(
	{
		usedGb: t.Number(),
		totalGb: t.Number(),
		percent: t.Number(),
	},
	{ $id: "PreMajorDiskSpaceDetails" },
);

export type PreMajorDiskSpaceDetails = typeof PreMajorDiskSpaceDetailsSchema.static;

const ChecklistItemSchema = <TCode extends string, TDetails extends TSchema>(code: TCode, details: TDetails) =>
	t.Object({ code: t.Literal(code), status: ChecklistItemStatusSchema, details });

export const PreMajorChecklistItemsSchema = t.Object(
	{
		backup: ChecklistItemSchema("backup", PreMajorBackupDetailsSchema),
		activeStreams: ChecklistItemSchema("active_streams", PreMajorCountDetailsSchema),
		pendingMigrations: ChecklistItemSchema("pending_migrations", PreMajorCountDetailsSchema),
		watchedHistory: ChecklistItemSchema("watched_history", PreMajorCountDetailsSchema),
		counts: ChecklistItemSchema("counts", PreMajorCountsDetailsSchema),
		diskSpace: ChecklistItemSchema("disk_space", t.Union([t.Null(), PreMajorDiskSpaceDetailsSchema])),
	},
	{ $id: "PreMajorChecklistItems" },
);

export type PreMajorChecklistItems = typeof PreMajorChecklistItemsSchema.static;

/** Read-only pre-major readiness report; item codes and blocking reasons are stable API values. */
export const PreMajorChecklistSchema = t.Object(
	{
		ready: t.Boolean(),
		blockingReasons: t.Array(t.String()),
		items: PreMajorChecklistItemsSchema,
	},
	{ $id: "PreMajorChecklist" },
);

export type PreMajorChecklist = typeof PreMajorChecklistSchema.static;
export type PreMajorChecklistItem = PreMajorChecklist["items"][keyof PreMajorChecklist["items"]];

export type SidecarType = typeof SidecarTypeSchema.static;

export type ChecklistItemStatus = typeof ChecklistItemStatusSchema.static;
