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
import type { RequestOptions } from "../../core/types";

export class AdminDatabaseClient extends BaseResource {
	getDatabaseBackups(requestOptions?: RequestOptions): Promise<AdminDatabaseBackupWithManifest[]> {
		return this._get("/admin/database/backups", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	createDatabaseBackup(requestOptions?: RequestOptions): Promise<AdminDatabaseBackupWithManifest> {
		return this._post("/admin/database/backups", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Stores an uploaded SQLite backup; the server refuses it unless backup upload is turned on in system settings. */
	uploadDatabaseBackup(file: Blob, requestOptions?: RequestOptions): Promise<AdminDatabaseBackupWithManifest> {
		const body = new FormData();
		body.set("file", file, "backup.sqlite");

		return this._post("/admin/database/backups", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Runs SQLite's quick consistency check on the live database. */
	getDatabaseIntegrity(requestOptions?: RequestOptions): Promise<DatabaseIntegrity> {
		return this._get("/admin/database/integrity", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Lists the migrations this server ships and how many the database has applied. */
	getDatabaseMigrations(requestOptions?: RequestOptions): Promise<DatabaseMigrationStatus> {
		return this._get("/admin/database/migrations", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Refreshes SQLite's planner statistics (`PRAGMA optimize`). */
	optimizeDatabase(requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post("/admin/database/optimize", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteDatabaseBackup(fileName: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._delete(`/admin/database/backups/${this.segment(fileName)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	restoreDatabase(
		fileName: string,
		options: {
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
			confirmToken?: string | undefined;
		} = {},
		requestOptions?: RequestOptions,
	): Promise<AdminDatabaseRestoreWithManifest> {
		return this._post("/admin/database/restore", {
			body: { fileName, force: options.force, pathRemap: options.pathRemap, confirmToken: options.confirmToken, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Offsite backups ──────────────────────────────────────────────────────
	/** Targets are configured via the `system.database.backupTargets` system setting; this lists them with their last run status. */
	getBackupTargets(requestOptions?: RequestOptions): Promise<BackupTargetView[]> {
		return this._get("/admin/backup-targets", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	testBackupTarget(id: string, requestOptions?: RequestOptions): Promise<BackupTargetResult> {
		return this._post(`/admin/backup-targets/${this.segment(id)}/test`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	runBackupTarget(id: string, requestOptions?: RequestOptions): Promise<BackupTargetResult> {
		return this._post(`/admin/backup-targets/${this.segment(id)}/run`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Downloads a stored SQLite backup; `X-Backup-Manifest-Status` reports its manifest state. */
	downloadDatabaseBackup(fileName: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/admin/database/backups/${this.segment(fileName)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Read-only validation of a restore: row counts, migrations, streams, disk space and the path remap plan. */
	previewDatabaseRestore(
		body: {
			fileName: string;
			force?: boolean | undefined;
			pathRemap?: Array<{ from: string; to: string }> | undefined;
		},
		requestOptions?: RequestOptions,
	): Promise<AdminDatabaseRestorePreview & MaintenancePreviewResponse> {
		return this._post("/admin/database/restore", {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
