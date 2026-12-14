import type { AdminAuditOptions, AdminAuditPage, AdminAuditSummary, AdminLogFileInfo, AdminLogsPage } from "@sdk/common/admin";
import type { AdminAuditExportQuery } from "@sdk/common/admin-client-contracts";
import type { AdminAuditQuery, AdminLogsQuery } from "@sdk/common/admin-queries";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type { LogCleanupResult } from "@sdk/common/operation-results";
import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

/** Audit keeps its legacy `page`/`limit`, `ipAddress` and `requestId` parameters alongside the shared query. */
export type AdminAuditQueryParams<F extends string = string> = AdminAuditQuery<F> &
	PaginationQuery & {
		ipAddress?: string | undefined;
		requestId?: string | undefined;
	};

export class AdminLogsClient extends BaseResource {
	listFiles(requestOptions?: RequestOptions): Promise<AdminLogFileInfo[]> {
		return this._get("/admin/log-files", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	list<F extends string = string>(query?: AdminLogsQuery<F>, requestOptions?: RequestOptions): Promise<AdminLogsPage<F>> {
		return this._get<AdminLogsPage<F>>("/admin/logs", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getAuditSummary(
		query?: {
			action?: "create" | "update" | "delete" | undefined;
			resourceType?: string | undefined;
			actorUserId?: string | undefined;
			ipAddress?: string | undefined;
			requestId?: string | undefined;
			q?: string | undefined;
			from?: string | undefined;
			to?: string | undefined;
			limit?: number | undefined;
		},
		requestOptions?: RequestOptions,
	): Promise<AdminAuditSummary> {
		return this._get("/admin/audit/summary", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listAudit<F extends string = string>(query?: AdminAuditQueryParams<F>, requestOptions?: RequestOptions): Promise<AdminAuditPage<F>> {
		return this._get<AdminAuditPage<F>>("/admin/audit", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getAuditOptions(requestOptions?: RequestOptions): Promise<AdminAuditOptions> {
		return this._get("/admin/audit/facets", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteFile(fileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/log-files/${this.segment(fileId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** With `dryRun` the call only counts the log files that would be removed. */
	bulkDeleteFiles(
		retentionDays?: number,
		options: { dryRun?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<LogCleanupResult> {
		const body = { ...(retentionDays ? { olderThanDays: retentionDays } : {}), ...(options.dryRun ? { dryRun: true } : {}) };

		return this._post("/admin/log-files/bulk-delete", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Audit, dashboard and reports ────────────────────────────────────────
	/** Downloads the matching audit entries as CSV or JSON Lines; the raw response keeps the attachment headers. */
	exportAudit(query?: AdminAuditExportQuery, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/admin/audit/export", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getDiagnostics(requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/admin/system/diagnostics", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	exportResources(
		query?: { hours?: number | undefined; format?: "csv" | "json" | undefined },
		requestOptions?: RequestOptions,
	): Promise<Response> {
		return this._requestRaw("/admin/system/resources/export", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Logs and live sessions ───────────────────────────────────────────────
	/**
	 * Link to a session's log archive (ZIP). The URL carries no credentials; the browser opens it
	 * with the session cookie, as it does for the log bundle, and a native caller must attach
	 * the `Cookie` (or `Authorization`) header itself.
	 */
	getLiveSessionLogUrl(sessionId: string): string {
		return this.apiUrl(`/admin/live-activity/${this.segment(sessionId)}/log`).toString();
	}

	/** Downloads the FFmpeg log archive of a live or recently ended session. */
	getLiveSessionLog(sessionId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/admin/live-activity/${this.segment(sessionId)}/log`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	downloadBundle(requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/admin/log-files/bundle", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	downloadFile(fileId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/admin/log-files/${this.segment(fileId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
