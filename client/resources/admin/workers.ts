import type { AdminDownloadJobsQuery, AdminWorkerJobsQuery } from "@sdk/common/admin-queries";
import type { SuccessResponse } from "@sdk/common/api";
import type { AdminDownloadsResponse, AutoDeletePreview } from "@sdk/common/downloads";
import type {
	CancelAllResponse,
	CancelWorkerResponse,
	ResumeWorkerOperationResponse,
	RunWorkerResponse,
} from "@sdk/common/operation-results";
import type { PaginatedResponse } from "@sdk/common/pagination";
import type {
	PurgeWorkerHistoryOptions,
	PurgeWorkerHistoryResponse,
	UpdateWorkerBody,
	UpdateWorkerResult,
	WorkerCategory,
	WorkerCategoryRunResponse,
	WorkerJob,
	WorkerOperation,
	WorkerOperationJobsResponse,
	WorkerRetryResponse,
	WorkerSummary,
	WorkerWatchdogState,
} from "@sdk/common/workers";
import { BaseResource } from "../../core/base-resource";

export class AdminWorkersClient extends BaseResource {
	// ─── Workers & Schedules ──────────────────────────────────────────────────
	getWorkers(): Promise<WorkerSummary[]> {
		return this._get("/admin/workers");
	}

	runWorker(workerId: string, data?: unknown): Promise<RunWorkerResponse> {
		return this._post(`/admin/workers/${this.segment(workerId)}/run`, { body: data });
	}

	runWorkerCategory(category: WorkerCategory): Promise<WorkerCategoryRunResponse> {
		return this._post("/admin/workers/bulk-run", { body: { category } });
	}

	cancelWorker(workerId: string): Promise<CancelWorkerResponse> {
		return this._post(`/admin/workers/${this.segment(workerId)}/cancel`, { body: undefined });
	}

	cancelAllWorkers(options: { dryRun?: boolean } = {}): Promise<CancelAllResponse> {
		return this._post("/admin/workers/bulk-cancel", { body: options });
	}

	resumeWorkerOperation(operationId: string): Promise<ResumeWorkerOperationResponse> {
		return this._post(`/admin/operations/${this.segment(operationId)}/resume`, { body: undefined });
	}

	/** Pauses or resumes a worker's scheduled runs and/or replaces its triggers; returns the resulting schedule state. */
	updateWorker(workerId: string, body: UpdateWorkerBody): Promise<UpdateWorkerResult> {
		return this._patch(`/admin/workers/${this.segment(workerId)}`, { body });
	}

	purgeWorkerHistory(options?: PurgeWorkerHistoryOptions): Promise<PurgeWorkerHistoryResponse> {
		return this._post("/admin/jobs/bulk-delete", { body: options ?? {} });
	}

	// ─── Worker Jobs ──────────────────────────────────────────────────────────
	getWorkerJobs(query?: AdminWorkerJobsQuery): Promise<PaginatedResponse<WorkerJob>> {
		return this._get("/admin/jobs", { query });
	}

	cancelWorkerJob(jobId: string): Promise<SuccessResponse> {
		return this._post(`/admin/jobs/${this.segment(jobId)}/cancel`, { body: undefined });
	}

	retryWorkerJob(jobId: string): Promise<WorkerRetryResponse> {
		return this._post(`/admin/jobs/${this.segment(jobId)}/retry`, { body: undefined });
	}

	getWorkerWatchdog(): Promise<WorkerWatchdogState> {
		return this._get("/admin/workers/watchdog");
	}

	// ─── Worker Operations (Batches) ──────────────────────────────────────────
	getWorkerOperations(query?: {
		page?: number | undefined;
		limit?: number | undefined;
		status?: "pending" | "running" | "completed" | "failed" | "cancelled" | "active" | undefined;
	}): Promise<PaginatedResponse<WorkerOperation>> {
		return this._get("/admin/operations", { query });
	}

	getWorkerOperation(operationId: string): Promise<WorkerOperation> {
		return this._get(`/admin/operations/${this.segment(operationId)}`);
	}

	getWorkerOperationJobs(
		operationId: string,
		query?: {
			page?: number | undefined;
			limit?: number | undefined;
			status?: "pending" | "running" | "completed" | "failed" | "cancelled" | undefined;
			q?: string | undefined;
		},
	): Promise<WorkerOperationJobsResponse> {
		return this._get(`/admin/operations/${this.segment(operationId)}/jobs`, { query });
	}

	cancelWorkerOperation(operationId: string): Promise<SuccessResponse> {
		return this._post(`/admin/operations/${this.segment(operationId)}/cancel`, { body: undefined });
	}

	cancelAllWorkerOperations(options: { dryRun?: boolean } = {}): Promise<CancelAllResponse> {
		return this._post("/admin/operations/bulk-cancel", { body: options });
	}

	getDownloadJobs(query?: AdminDownloadJobsQuery): Promise<AdminDownloadsResponse> {
		return this._get("/admin/downloads", { query });
	}

	deleteDownloadJob(jobId: string): Promise<void> {
		return this._delete<void>(`/admin/downloads/${this.segment(jobId)}`);
	}

	getDownloadsAutoDeletePreview(): Promise<AutoDeletePreview> {
		return this._get("/admin/downloads/auto-delete");
	}

	getWorkerJob(jobId: string): Promise<WorkerJob> {
		return this._get(`/admin/jobs/${this.segment(jobId)}`);
	}
}
