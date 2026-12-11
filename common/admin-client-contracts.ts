import { t } from "elysia";

/** Filters of the admin audit export; the server caps the export at 10 000 entries. */
export const AdminAuditExportQuerySchema = t.Object(
	{
		action: t.Optional(t.Union([t.Literal("create"), t.Literal("update"), t.Literal("delete")])),
		resourceType: t.Optional(t.String()),
		actorUserId: t.Optional(t.String()),
		ipAddress: t.Optional(t.String()),
		requestId: t.Optional(t.String()),
		q: t.Optional(t.String()),
		from: t.Optional(t.String()),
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
		modifiedAt: t.String({ format: "date-time" }),
		library: OrphanSidecarLibrarySchema,
		actions: t.Array(t.Union([t.Literal("delete"), t.Literal("move"), t.Literal("export")])),
	},
	{ $id: "OrphanSidecar" },
);

export type OrphanSidecar = typeof OrphanSidecarSchema.static;

export const OrphanSidecarsQuerySchema = t.Object(
	{
		page: t.Optional(t.Integer({ minimum: 1 })),
		limit: t.Optional(t.Integer({ minimum: 1, maximum: 200 })),
		fields: t.Optional(t.String()),
		libraryId: t.Optional(t.String()),
		type: t.Optional(SidecarTypeSchema),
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

const ChecklistItemSchema = <TCode extends string>(code: TCode) =>
	t.Object({ code: t.Literal(code), status: ChecklistItemStatusSchema, details: t.Unknown() });
export const PreMajorChecklistItemsSchema = t.Object(
	{
		backup: ChecklistItemSchema("backup"),
		activeStreams: ChecklistItemSchema("active_streams"),
		pendingMigrations: ChecklistItemSchema("pending_migrations"),
		watchedHistory: ChecklistItemSchema("watched_history"),
		counts: ChecklistItemSchema("counts"),
		diskSpace: ChecklistItemSchema("disk_space"),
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

/** The admin dashboard is a coarse view over independently versioned service summaries. */
export const AdminDashboardSchema = t.Object(
	{
		stats: t.Record(t.String(), t.Unknown()),
		resources: t.Record(t.String(), t.Unknown()),
		providers: t.Array(t.Record(t.String(), t.Unknown())),
		plugins: t.Array(t.Record(t.String(), t.Unknown())),
		settings: t.Record(t.String(), t.Unknown()),
	},
	{ $id: "AdminDashboard" },
);

export type AdminDashboard = typeof AdminDashboardSchema.static;

export type SidecarType = typeof SidecarTypeSchema.static;

export type ChecklistItemStatus = typeof ChecklistItemStatusSchema.static;
