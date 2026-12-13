import type { AdminAuditOptions, AdminAuditPage, AdminAuditSummary, AdminLogFileInfo, AdminLogsPage } from "@sdk/common/admin";
import type { AdminAuditExportQuery } from "@sdk/common/admin-client-contracts";
import type { AdminAuditQuery, AdminLogsQuery } from "@sdk/common/admin-queries";
import type { SuccessResponse } from "@sdk/common/api";
import type { LogCleanupResult } from "@sdk/common/operation-results";
import type { PaginationQuery } from "@sdk/common/pagination";
import { BaseResource } from "../../core/base-resource";

/** Audit keeps its legacy `page`/`limit`, `ipAddress` and `requestId` parameters alongside the shared query. */
export type AdminAuditQueryParams = AdminAuditQuery &
	PaginationQuery & {
		ipAddress?: string | undefined;
		requestId?: string | undefined;
	};

export class AdminLogsClient extends BaseResource {
	getLogFiles(): Promise<AdminLogFileInfo[]> {
		return this._get("/admin/log-files");
	}

	getLogs(query?: AdminLogsQuery): Promise<AdminLogsPage> {
		return this._get("/admin/logs", { query });
	}

	getAuditSummary(query?: {
		action?: "create" | "update" | "delete" | undefined;
		resourceType?: string | undefined;
		actorUserId?: string | undefined;
		ipAddress?: string | undefined;
		requestId?: string | undefined;
		q?: string | undefined;
		from?: string | undefined;
		to?: string | undefined;
		limit?: number | undefined;
	}): Promise<AdminAuditSummary> {
		return this._get("/admin/audit/summary", { query });
	}

	getAudit(query?: AdminAuditQueryParams): Promise<AdminAuditPage> {
		return this._get("/admin/audit", { query });
	}

	getAuditOptions(): Promise<AdminAuditOptions> {
		return this._get("/admin/audit/facets");
	}

	deleteLogFile(fileId: string): Promise<SuccessResponse> {
		return this._delete(`/admin/log-files/${encodeURIComponent(fileId)}`);
	}

	/** With `dryRun` the call only counts the log files that would be removed. */
	cleanupLogs(retentionDays?: number, options: { dryRun?: boolean | undefined } = {}): Promise<LogCleanupResult> {
		const body = { ...(retentionDays ? { olderThanDays: retentionDays } : {}), ...(options.dryRun ? { dryRun: true } : {}) };

		return this._post("/admin/log-files/bulk-delete", { body });
	}

	// ─── Audit, dashboard and reports ────────────────────────────────────────
	/** Downloads the matching audit entries as CSV or JSON Lines; the raw response keeps the attachment headers. */
	exportAudit(query?: AdminAuditExportQuery): Promise<Response> {
		return this._requestRaw("/admin/audit/export", { query });
	}

	getDiagnostics(): Promise<Response> {
		return this._requestRaw("/admin/system/diagnostics");
	}

	exportResources(query?: { hours?: number | undefined; format?: "csv" | "json" | undefined }): Promise<Response> {
		return this._requestRaw("/admin/system/resources/export", { query });
	}

	// ─── Logs and live sessions ───────────────────────────────────────────────
	/** Downloads the FFmpeg log archive of a live or recently ended session. */
	getLiveSessionLog(sessionId: string): Promise<Response> {
		return this._requestRaw(`/admin/live-activity/${encodeURIComponent(sessionId)}/log`);
	}

	getLogsBundle(): Promise<Response> {
		return this._requestRaw("/admin/log-files/bundle");
	}

	downloadLog(fileId: string): Promise<Response> {
		return this._requestRaw(`/admin/log-files/${encodeURIComponent(fileId)}`);
	}
}
