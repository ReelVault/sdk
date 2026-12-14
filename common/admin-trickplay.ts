import { type BulkItemResult, BulkItemResultSchemaWith, type BulkResult, BulkResultSchemaWith } from "./contract/bulk";
import { t } from "./schema-t";

/** Coverage and storage usage of built-in (core) trickplay artifacts. */
export const TrickplayStatsSchema = t.Object(
	{
		total: t.Integer(),
		withTrickplay: t.Integer(),
		missingTrickplay: t.Integer(),
		/** Bytes stored for core trickplay artifacts (sprites + VTT). */
		storageBytes: t.Integer(),
		/** Effective core artifacts budget in bytes (`system.artifacts.coreMaxStorageGb`, 0 = auto-derived). */
		storageBudgetBytes: t.Integer(),
	},
	{ $id: "TrickplayStats" },
);

export type TrickplayStats = typeof TrickplayStatsSchema.static;
export const DerivativesSummaryTrickplaySchema = t.Object(
	{
		generations: t.Integer({ minimum: 0 }),
		global: t.Integer({ minimum: 0 }),
		sidecar: t.Integer({ minimum: 0 }),
		withManifest: t.Integer({ minimum: 0 }),
		orphanDirectories: t.Integer({ minimum: 0 }),
		orphanBytes: t.Integer({ minimum: 0 }),
	},
	{ $id: "DerivativesSummaryTrickplay" },
);

export type DerivativesSummaryTrickplay = typeof DerivativesSummaryTrickplaySchema.static;

/** Where generated previews live and how many old directories are unreachable. */
export const DerivativesSummarySchema = t.Object(
	{
		trickplay: DerivativesSummaryTrickplaySchema,
	},
	{ $id: "DerivativesSummary" },
);

export type DerivativesSummary = typeof DerivativesSummarySchema.static;

/** Non-null storage target for an explicit migration command. */
export const TrickplayStorageTargetSchema = t.Union([t.Literal("global"), t.Literal("sidecar")], { $id: "TrickplayStorageTarget" });
export type TrickplayStorageTarget = typeof TrickplayStorageTargetSchema.static;

export const TrickplayStorageMigrationRequestSchema = t.Object(
	{
		to: TrickplayStorageTargetSchema,
		libraryId: t.Optional(t.String({ minLength: 1 })),
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "TrickplayStorageMigrationRequest" },
);

export type TrickplayStorageMigrationRequest = typeof TrickplayStorageMigrationRequestSchema.static;
/** One media file's migration outcome; `from`/`to` name the storage it moved between and `reason` why it did not move. */
export const TrickplayStorageMigrationItemSchema = BulkItemResultSchemaWith(
	{
		from: t.Optional(TrickplayStorageTargetSchema),
		to: t.Optional(TrickplayStorageTargetSchema),
		reason: t.Optional(t.String()),
	},
	"TrickplayStorageMigrationItem",
);

export type TrickplayStorageMigrationItem = BulkItemResult & {
	from?: TrickplayStorageTarget;
	to?: TrickplayStorageTarget;
	reason?: string;
};

export const TrickplayStorageMigrationResultSchema = BulkResultSchemaWith(
	TrickplayStorageMigrationItemSchema,
	{ to: TrickplayStorageTargetSchema },
	"TrickplayStorageMigrationResult",
);

export type TrickplayStorageMigrationResult = Omit<BulkResult, "results"> & {
	to: TrickplayStorageTarget;
	results: TrickplayStorageMigrationItem[];
};

export const TrickplayOrphanDeleteRequestSchema = t.Object(
	{
		dryRun: t.Optional(t.Boolean()),
		paths: t.Optional(t.Array(t.String({ minLength: 1 }))),
	},
	{ $id: "TrickplayOrphanDeleteRequest" },
);

export type TrickplayOrphanDeleteRequest = typeof TrickplayOrphanDeleteRequestSchema.static;

export const TrickplayOrphanDeleteResultSchema = t.Object(
	{
		dryRun: t.Boolean(),
		deleted: t.Integer({ minimum: 0 }),
		bytes: t.Integer({ minimum: 0 }),
		paths: t.Array(t.String()),
	},
	{ $id: "TrickplayOrphanDeleteResult" },
);

export type TrickplayOrphanDeleteResult = typeof TrickplayOrphanDeleteResultSchema.static;

/** What removing trickplay previews took away: the media files that had them and the artifact rows deleted. `dryRun` is true when the request only counted and nothing was removed. */
export const TrickplayDeleteResultSchema = t.Object(
	{
		dryRun: t.Boolean(),
		mediaFiles: t.Integer({ minimum: 0 }),
		artifacts: t.Integer({ minimum: 0 }),
	},
	{ $id: "TrickplayDeleteResult" },
);

export type TrickplayDeleteResult = typeof TrickplayDeleteResultSchema.static;

/**
 * One library, title or season, or several titles at once (`scope: "titles"` with `ids`), queued as one operation.
 * Regenerate files that already have previews too; without `force` only files with none are queued.
 */
export const TrickplayRegenerateRequestSchema = t.Union(
	[
		t.Object({
			scope: t.Union([t.Literal("library"), t.Literal("title"), t.Literal("season")]),
			id: t.String({ minLength: 1, maxLength: 128 }),
			force: t.Optional(t.Boolean()),
		}),
		t.Object({
			scope: t.Literal("titles"),
			ids: t.Array(t.String({ minLength: 1, maxLength: 128 }), { minItems: 1, maxItems: 50 }),
			force: t.Optional(t.Boolean()),
		}),
	],
	{ $id: "TrickplayRegenerateRequest" },
);

export type TrickplayRegenerateRequest = typeof TrickplayRegenerateRequestSchema.static;

export const TrickplayRegenerationQueuedSchema = t.Object(
	{
		operationId: t.Optional(t.String()),
		/** Files in the scope that match, before the per-request cap. */
		matching: t.Integer({ minimum: 0 }),
		enqueued: t.Integer({ minimum: 0 }),
		/** Matching files a later request has to queue, because this one stopped at the cap. */
		remaining: t.Integer({ minimum: 0 }),
	},
	{ $id: "TrickplayRegenerationQueued" },
);

export type TrickplayRegenerationQueued = typeof TrickplayRegenerationQueuedSchema.static;

export const TrickplayRegenerationReportSchema = t.Object(
	{
		operationId: t.String(),
		total: t.Integer({ minimum: 0 }),
		generated: t.Integer({ minimum: 0 }),
		/** Completed jobs the artifact storage budget skipped. */
		skippedStorageBudget: t.Integer({ minimum: 0 }),
		/** Completed jobs skipped for another reason, such as a file without a duration. */
		skippedOther: t.Integer({ minimum: 0 }),
		failed: t.Integer({ minimum: 0 }),
		cancelled: t.Integer({ minimum: 0 }),
		unfinished: t.Integer({ minimum: 0 }),
	},
	{ $id: "TrickplayRegenerationReport" },
);

export type TrickplayRegenerationReport = typeof TrickplayRegenerationReportSchema.static;
