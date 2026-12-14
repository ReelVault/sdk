import type { AdminDownloadJobsQuery, AdminWorkerJobsQuery } from "@sdk/common/admin-queries";
import type { SuccessResponse } from "@sdk/common/api";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
import type { AdminDownloadsResponse, AutoDeletePreview } from "@sdk/common/downloads";
import type {
	CancelAllResponse,
	CancelWorkerResponse,
	ResumeWorkerOperationResponse,
	RunWorkerResponse,
} from "@sdk/common/operation-results";
import type {
	PurgeWorkerHistoryOptions,
	PurgeWorkerHistoryResponse,
	UpdateWorkerBody,
	UpdateWorkerResult,
	WorkerCategory,
	WorkerCategoryRunResponse,
	WorkerJob,
	WorkerJobState,
	WorkerOperation,
	WorkerOperationJobsResponse,
	WorkerRetryResponse,
	WorkerStatusFilter,
	WorkerSummary,
	WorkerWatchdogState,
} from "@sdk/common/workers";
import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

export class AdminWorkersClient extends BaseResource {
	// ─── Workers & Schedules ──────────────────────────────────────────────────
	getWorkers(requestOptions?: RequestOptions): Promise<WorkerSummary[]> {
		return this._get("/admin/workers", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	runWorker(workerId: string, data?: unknown, requestOptions?: RequestOptions): Promise<RunWorkerResponse> {
		return this._post(`/admin/workers/${this.segment(workerId)}/run`, {
			body: data,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	runWorkerCategory(category: WorkerCategory, requestOptions?: RequestOptions): Promise<WorkerCategoryRunResponse> {
		return this._post("/admin/workers/bulk-run", {
			body: { category },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancelWorker(workerId: string, requestOptions?: RequestOptions): Promise<CancelWorkerResponse> {
		return this._post(`/admin/workers/${this.segment(workerId)}/cancel`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancelAllWorkers(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<CancelAllResponse> {
		return this._post("/admin/workers/bulk-cancel", {
			body: options,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	resumeWorkerOperation(operationId: string, requestOptions?: RequestOptions): Promise<ResumeWorkerOperationResponse> {
		return this._post(`/admin/operations/${this.segment(operationId)}/resume`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Pauses or resumes a worker's scheduled runs and/or replaces its triggers; returns the resulting schedule state. */
	updateWorker(workerId: string, body: UpdateWorkerBody, requestOptions?: RequestOptions): Promise<UpdateWorkerResult> {
		return this._patch(`/admin/workers/${this.segment(workerId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	purgeWorkerHistory(options?: PurgeWorkerHistoryOptions, requestOptions?: RequestOptions): Promise<PurgeWorkerHistoryResponse> {
		return this._post("/admin/jobs/bulk-delete", {
			body: options ?? {},
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Worker Jobs ──────────────────────────────────────────────────────────
	getWorkerJobs<F extends string = string>(
		query?: AdminWorkerJobsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<WorkerJob, F>>> {
		return this._get<PaginatedResponse<SelectFields<WorkerJob, F>>>("/admin/jobs", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancelWorkerJob(jobId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post(`/admin/jobs/${this.segment(jobId)}/cancel`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	retryWorkerJob(jobId: string, requestOptions?: RequestOptions): Promise<WorkerRetryResponse> {
		return this._post(`/admin/jobs/${this.segment(jobId)}/retry`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getWorkerWatchdog(requestOptions?: RequestOptions): Promise<WorkerWatchdogState> {
		return this._get("/admin/workers/watchdog", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Worker Operations (Batches) ──────────────────────────────────────────
	getWorkerOperations(
		query?: PaginationQuery & { status?: WorkerStatusFilter | undefined },
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<WorkerOperation>> {
		return this._get("/admin/operations", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getWorkerOperation(operationId: string, requestOptions?: RequestOptions): Promise<WorkerOperation> {
		return this._get(`/admin/operations/${this.segment(operationId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getWorkerOperationJobs(
		operationId: string,
		query?: PaginationQuery & { status?: WorkerJobState | undefined; q?: string | undefined },
		requestOptions?: RequestOptions,
	): Promise<WorkerOperationJobsResponse> {
		return this._get(`/admin/operations/${this.segment(operationId)}/jobs`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancelWorkerOperation(operationId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post(`/admin/operations/${this.segment(operationId)}/cancel`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancelAllWorkerOperations(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<CancelAllResponse> {
		return this._post("/admin/operations/bulk-cancel", {
			body: options,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getDownloadJobs<F extends string = string>(
		query?: AdminDownloadJobsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<AdminDownloadsResponse<F>> {
		return this._get<AdminDownloadsResponse<F>>("/admin/downloads", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteDownloadJob(jobId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/downloads/${this.segment(jobId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getDownloadsAutoDeletePreview(requestOptions?: RequestOptions): Promise<AutoDeletePreview> {
		return this._get("/admin/downloads/auto-delete", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getWorkerJob(jobId: string, requestOptions?: RequestOptions): Promise<WorkerJob> {
		return this._get(`/admin/jobs/${this.segment(jobId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
