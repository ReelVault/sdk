import type { DatabaseIntegrity, DatabaseMigrationStatus } from "@sdk/common/admin";
import type { BackupTargetResult, BackupTargetView } from "@sdk/common/admin-backup-targets";
import type {
	AdminDatabaseBackupWithManifest,
	AdminDatabaseRestorePreview,
	AdminDatabaseRestoreWithManifest,
} from "@sdk/common/admin-database";
import type { MaintenancePreviewResponse } from "@sdk/common/admin-maintenance";
import type { SuccessResponse } from "@sdk/common/api";
import { BaseResource } from "../../core/base-resource";

export class AdminDatabaseClient extends BaseResource {
	getDatabaseBackups(): Promise<AdminDatabaseBackupWithManifest[]> {
		return this._get("/admin/database/backups");
	}

	createDatabaseBackup(): Promise<AdminDatabaseBackupWithManifest> {
		return this._post("/admin/database/backups", { body: undefined });
	}

	/** Stores an uploaded SQLite backup; the server refuses it unless backup upload is turned on in system settings. */
	uploadDatabaseBackup(file: Blob): Promise<AdminDatabaseBackupWithManifest> {
		const body = new FormData();
		body.set("file", file, "backup.sqlite");

		return this._post("/admin/database/backups/upload", { body });
	}

	/** Runs SQLite's quick consistency check on the live database. */
	getDatabaseIntegrity(): Promise<DatabaseIntegrity> {
		return this._get("/admin/database/integrity");
	}

	/** Lists the migrations this server ships and how many the database has applied. */
	getDatabaseMigrations(): Promise<DatabaseMigrationStatus> {
		return this._get("/admin/database/migrations");
	}

	/** Refreshes SQLite's planner statistics (`PRAGMA optimize`). */
	optimizeDatabase(): Promise<SuccessResponse> {
		return this._post("/admin/database/optimize", { body: undefined });
	}

	deleteDatabaseBackup(fileName: string): Promise<SuccessResponse> {
		return this._delete(`/admin/database/backups/${fileName}`);
	}

	restoreDatabase(
		fileName: string,
		options: {
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
			confirmToken?: string | undefined;
		} = {},
	): Promise<AdminDatabaseRestoreWithManifest> {
		return this._post("/admin/database/restore", {
			body: { fileName, force: options.force, pathRemap: options.pathRemap, confirmToken: options.confirmToken, dryRun: false },
		});
	}

	// ─── Offsite backups ──────────────────────────────────────────────────────
	/** Targets are configured via the `system.database.backupTargets` system setting; this lists them with their last run status. */
	getBackupTargets(): Promise<BackupTargetView[]> {
		return this._get("/admin/backup-targets");
	}

	testBackupTarget(id: string): Promise<BackupTargetResult> {
		return this._post(`/admin/backup-targets/${encodeURIComponent(id)}/test`, { body: undefined });
	}

	runBackupTarget(id: string): Promise<BackupTargetResult> {
		return this._post(`/admin/backup-targets/${encodeURIComponent(id)}/run`, { body: undefined });
	}

	/** Downloads a stored SQLite backup; `X-Backup-Manifest-Status` reports its manifest state. */
	downloadDatabaseBackup(fileName: string): Promise<Response> {
		return this._requestRaw(`/admin/database/backups/${encodeURIComponent(fileName)}`);
	}

	/** Read-only validation of a restore: row counts, migrations, streams, disk space and the path remap plan. */
	previewDatabaseRestore(body: {
		fileName: string;
		force?: boolean | undefined;
		pathRemap?: Array<{ from: string; to: string }> | undefined;
	}): Promise<AdminDatabaseRestorePreview & MaintenancePreviewResponse> {
		return this._post("/admin/database/restore", { body: { ...body, dryRun: true } });
	}
}
