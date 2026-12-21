import type { AdminDownloadJobsQuery, AdminWorkerJobsQuery } from "@sdk/common/admin-queries";
import type { SuccessResponse } from "@sdk/common/api";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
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
	list(requestOptions?: RequestOptions): Promise<WorkerSummary[]> {
		return this._get("/admin/workers", {
			requestOptions,
		});
	}

	/** Reads one registered worker's queue statistics, schedule and last execution state. */
	get(workerId: string, requestOptions?: RequestOptions): Promise<WorkerSummary> {
		return this._get(`/admin/workers/${this.segment(workerId)}`, {
			requestOptions,
		});
	}

	run(workerId: string, data?: unknown, requestOptions?: RequestOptions): Promise<RunWorkerResponse> {
		return this._post(`/admin/workers/${this.segment(workerId)}/run`, {
			body: data,
			requestOptions,
		});
	}

	runCategory(category: WorkerCategory, requestOptions?: RequestOptions): Promise<WorkerCategoryRunResponse> {
		return this._post("/admin/workers/bulk-run", {
			body: { category },
			requestOptions,
		});
	}

	cancel(workerId: string, requestOptions?: RequestOptions): Promise<CancelWorkerResponse> {
		return this._post(`/admin/workers/${this.segment(workerId)}/cancel`, {
			body: undefined,
			requestOptions,
		});
	}

	bulkCancel(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<CancelAllResponse> {
		return this._post("/admin/workers/bulk-cancel", {
			body: options,
			requestOptions,
		});
	}

	resumeOperation(operationId: string, requestOptions?: RequestOptions): Promise<ResumeWorkerOperationResponse> {
		return this._post(`/admin/operations/${this.segment(operationId)}/resume`, {
			body: undefined,
			requestOptions,
		});
	}

	/** Pauses or resumes a worker's scheduled runs and/or replaces its triggers; returns the resulting schedule state. */
	update(workerId: string, body: UpdateWorkerBody, requestOptions?: RequestOptions): Promise<UpdateWorkerResult> {
		return this._patch(`/admin/workers/${this.segment(workerId)}`, {
			body,
			requestOptions,
		});
	}

	bulkDeleteJobHistory(options?: PurgeWorkerHistoryOptions, requestOptions?: RequestOptions): Promise<PurgeWorkerHistoryResponse> {
		return this._post("/admin/jobs/bulk-delete", {
			body: options ?? {},
			requestOptions,
		});
	}

	// ─── Worker Jobs ──────────────────────────────────────────────────────────
	listJobs<F extends string = string>(
		query?: AdminWorkerJobsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<WorkerJob, F>>> {
		return this._get<Page<SelectFields<WorkerJob, F>>>("/admin/jobs", {
			query,
			requestOptions,
		});
	}

	cancelJob(jobId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post(`/admin/jobs/${this.segment(jobId)}/cancel`, {
			body: undefined,
			requestOptions,
		});
	}

	retryJob(jobId: string, requestOptions?: RequestOptions): Promise<WorkerRetryResponse> {
		return this._post(`/admin/jobs/${this.segment(jobId)}/retry`, {
			body: undefined,
			requestOptions,
		});
	}

	getWatchdog(requestOptions?: RequestOptions): Promise<WorkerWatchdogState> {
		return this._get("/admin/workers/watchdog", {
			requestOptions,
		});
	}

	// ─── Worker Operations (Batches) ──────────────────────────────────────────
	listOperations(
		query?: PaginationQuery & { status?: WorkerStatusFilter | undefined },
		requestOptions?: RequestOptions,
	): Promise<Page<WorkerOperation>> {
		return this._get("/admin/operations", {
			query,
			requestOptions,
		});
	}

	getOperation(operationId: string, requestOptions?: RequestOptions): Promise<WorkerOperation> {
		return this._get(`/admin/operations/${this.segment(operationId)}`, {
			requestOptions,
		});
	}

	listOperationJobs(
		operationId: string,
		query?: PaginationQuery & { status?: WorkerJobState | undefined; q?: string | undefined },
		requestOptions?: RequestOptions,
	): Promise<WorkerOperationJobsResponse> {
		return this._get(`/admin/operations/${this.segment(operationId)}/jobs`, {
			query,
			requestOptions,
		});
	}

	cancelOperation(operationId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post(`/admin/operations/${this.segment(operationId)}/cancel`, {
			body: undefined,
			requestOptions,
		});
	}

	bulkCancelOperations(options: { dryRun?: boolean } = {}, requestOptions?: RequestOptions): Promise<CancelAllResponse> {
		return this._post("/admin/operations/bulk-cancel", {
			body: options,
			requestOptions,
		});
	}

	listDownloadJobs<F extends string = string>(
		query?: AdminDownloadJobsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<AdminDownloadsResponse<F>> {
		return this._get<AdminDownloadsResponse<F>>("/admin/downloads", {
			query,
			requestOptions,
		});
	}

	deleteDownloadJob(jobId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/downloads/${this.segment(jobId)}`, {
			requestOptions,
		});
	}

	getDownloadsAutoDeletePreview(requestOptions?: RequestOptions): Promise<AutoDeletePreview> {
		return this._get("/admin/downloads/auto-delete", {
			requestOptions,
		});
	}

	getJob(jobId: string, requestOptions?: RequestOptions): Promise<WorkerJob> {
		return this._get(`/admin/jobs/${this.segment(jobId)}`, {
			requestOptions,
		});
	}
}
