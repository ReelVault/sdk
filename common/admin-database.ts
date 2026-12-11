import { t } from "elysia";
import { AdminDatabaseBackupSchema, AdminDatabaseRestoreResponseSchema } from "./admin";

export const BackupManifestStatusSchema = t.Union([t.Literal("valid"), t.Literal("legacy"), t.Literal("invalid")], {
	$id: "BackupManifestStatus",
});

export type BackupManifestStatus = typeof BackupManifestStatusSchema.static;

export const AdminDatabaseBackupWithManifestSchema = t.Object(
	{
		...AdminDatabaseBackupSchema.properties,
		manifestStatus: BackupManifestStatusSchema,
	},
	{ $id: "AdminDatabaseBackupWithManifest" },
);

export type AdminDatabaseBackupWithManifest = typeof AdminDatabaseBackupWithManifestSchema.static;

export const AdminDatabaseBackupWithManifestListSchema = t.Array(AdminDatabaseBackupWithManifestSchema, {
	$id: "AdminDatabaseBackupWithManifestList",
});

export type AdminDatabaseBackupWithManifestList = typeof AdminDatabaseBackupWithManifestListSchema.static;

/** A restore only returns here after the manifest passed verification: `invalid` never reaches the response. */
export const AdminDatabaseRestoreWithManifestSchema = t.Object(
	{
		...AdminDatabaseRestoreResponseSchema.properties,
		manifestStatus: t.Union([t.Literal("valid"), t.Literal("legacy")]),
	},
	{ $id: "AdminDatabaseRestoreWithManifest" },
);

export type AdminDatabaseRestoreWithManifest = typeof AdminDatabaseRestoreWithManifestSchema.static;

export const LibraryPathMappingSchema = t.Object(
	{ from: t.String({ minLength: 1 }), to: t.String({ minLength: 1 }) },
	{ $id: "LibraryPathMapping" },
);

export type LibraryPathMapping = typeof LibraryPathMappingSchema.static;

/** Body shared by both restore endpoints, including the read-only preview. */
export const AdminDatabaseRestoreRequestSchema = t.Object(
	{
		fileName: t.String({ minLength: 1 }),
		force: t.Optional(t.Boolean()),
		pathRemap: t.Optional(t.Array(LibraryPathMappingSchema)),
	},
	{ $id: "AdminDatabaseRestoreRequest" },
);

export type AdminDatabaseRestoreRequest = typeof AdminDatabaseRestoreRequestSchema.static;

/** Read-only restore preview. Never returned while the backup fails any validation. */
export const AdminDatabaseRestorePreviewSchema = t.Object(
	{
		fileName: t.String(),
		manifestStatus: t.Union([t.Literal("valid"), t.Literal("legacy")]),
		backup: t.Object({
			fileName: t.String(),
			sizeBytes: t.Integer(),
			createdAt: t.String(),
			serverVersion: t.String(),
			schemaVersion: t.Union([t.String(), t.Null()]),
			migrationTags: t.Array(t.String()),
		}),
		tables: t.Array(t.Object({ table: t.String(), rows: t.Integer() })),
		migration: t.Object({
			direction: t.Union([t.Literal("upgrade"), t.Literal("downgrade"), t.Literal("same")]),
			backupApplied: t.Integer(),
			liveApplied: t.Integer(),
			liveTotal: t.Integer(),
			pendingAfterRestore: t.Integer(),
			backupTags: t.Array(t.String()),
		}),
		activeStreams: t.Integer(),
		blockedByStreams: t.Boolean(),
		diskSpace: t.Object({ requiredBytes: t.Integer(), availableBytes: t.Integer(), sufficient: t.Boolean() }),
		pathRemap: t.Object({
			mappings: t.Array(LibraryPathMappingSchema),
			rewrites: t.Object({ libraryPaths: t.Integer(), mediaFiles: t.Integer() }),
			unmappedRoots: t.Array(t.String()),
		}),
	},
	{ $id: "AdminDatabaseRestorePreview" },
);

export type AdminDatabaseRestorePreview = typeof AdminDatabaseRestorePreviewSchema.static;
