import type { SuccessResponse } from "@sdk/common/api";
import type { SelectFields } from "@sdk/common/contract/fields";
import type {
	AutoDeletePreview,
	BulkDownloadsResponse,
	DownloadJob,
	DownloadJobQuery,
	DownloadSeasonQueueResult,
	DownloadsListItem,
	DownloadsListPage,
	DownloadsListQuery,
	PinDownloadResult,
	PrepareDownload,
	QueueSeasonDownload,
	SmartDownloadBody,
	SmartDownloadPlan,
	SmartDownloadQueueResponse,
} from "@sdk/common/downloads";
import { BaseResource } from "../core/base-resource";
import { ReelVaultError } from "../core/errors";
import type { RequestOptions } from "../core/types";

export type DownloadBulkAction = "cancel" | "retry" | "delete";

export class DownloadsClient extends BaseResource {
	list<F extends string>(query?: DownloadsListQuery<F>, requestOptions?: RequestOptions): Promise<DownloadsListPage<F>> {
		return this._get("/me/downloads", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	prepare(body: PrepareDownload, requestOptions?: RequestOptions): Promise<DownloadJob> {
		return this._post("/me/downloads", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues every episode of a season; the outcome of each episode comes back in `results`. */
	queueSeason(body: Omit<QueueSeasonDownload, "scope">, requestOptions?: RequestOptions): Promise<DownloadSeasonQueueResult> {
		return this._post("/me/downloads/bulk-create", {
			body: { ...body, scope: "season" },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The job, or `null` when it is missing or belongs to another profile (the server answers `404`); `include: ["display"]` adds its title and episode fields. */
	async getStatus<F extends string>(
		jobId: string,
		query?: DownloadJobQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<DownloadsListItem, F> | null> {
		try {
			return await this._get<SelectFields<DownloadsListItem, F>>(`/me/downloads/${this.segment(jobId)}`, {
				query,
				signal: requestOptions?.signal,
				timeout: requestOptions?.timeoutMs,
				headers: requestOptions?.headers,
			});
		} catch (error) {
			if (error instanceof ReelVaultError && error.status === 404) return null;
			throw error;
		}
	}

	/** Absolute download URL. It carries no credentials — opening it requires the session cookie (see `apiUrl`). */
	getFileUrl(jobId: string): string {
		return this.apiUrl(`/me/downloads/${this.segment(jobId)}/file`).toString();
	}

	/** Downloads the finished MP4 of a completed job; the raw response keeps the attachment headers. */
	getFile(jobId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/me/downloads/${this.segment(jobId)}/file`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancel(jobId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post<SuccessResponse>(`/me/downloads/${this.segment(jobId)}/cancel`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	retry(jobId: string, requestOptions?: RequestOptions): Promise<DownloadJob> {
		return this._post<DownloadJob>(`/me/downloads/${this.segment(jobId)}/retry`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	remove(jobId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/downloads/${this.segment(jobId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Applies one action to up to 50 of the active profile's jobs; each job reports its own outcome. */
	bulk(body: { action: DownloadBulkAction; jobIds: string[] }, requestOptions?: RequestOptions): Promise<BulkDownloadsResponse> {
		const payload = { jobIds: body.jobIds };
		if (body.action === "cancel")
			return this._post("/me/downloads/bulk-cancel", {
				body: payload,
				signal: requestOptions?.signal,
				timeout: requestOptions?.timeoutMs,
				headers: requestOptions?.headers,
			});
		if (body.action === "retry")
			return this._post("/me/downloads/bulk-retry", {
				body: payload,
				signal: requestOptions?.signal,
				timeout: requestOptions?.timeoutMs,
				headers: requestOptions?.headers,
			});

		return this._post("/me/downloads/bulk-delete", {
			body: payload,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Previews the smart-download queue of a series without enqueuing anything. */
	getSmartPlan(metadataId: string, query?: { limit?: number | undefined }, requestOptions?: RequestOptions): Promise<SmartDownloadPlan> {
		return this._get("/me/downloads/plan", {
			query: { metadataId, count: query?.limit },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues a bounded FIFO window of a series' remaining episodes. */
	queueSmart(body: Omit<SmartDownloadBody, "scope" | "dryRun">, requestOptions?: RequestOptions): Promise<SmartDownloadQueueResponse> {
		return this._post("/me/downloads/bulk-create", {
			body: { ...body, scope: "next-episodes", dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Pinned downloads survive the daily watched-retention sweep. */
	pin(jobId: string, pinned: boolean, requestOptions?: RequestOptions): Promise<PinDownloadResult> {
		return this._put(`/me/downloads/${this.segment(jobId)}/pin`, {
			body: { pinned },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getAutoDeletePreview(requestOptions?: RequestOptions): Promise<AutoDeletePreview> {
		return this._get("/me/downloads/auto-delete/preview", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
