import type {
	AutoDeletePreview,
	BulkDownloadsResponse,
	DownloadJob,
	DownloadSeasonQueueResult,
	DownloadsListQuery,
	DownloadsListResponse,
	PinDownloadResult,
	PrepareDownload,
	QueueSeasonDownload,
	SmartDownloadBody,
	SmartDownloadLimitQuery,
	SmartDownloadPlan,
	SmartDownloadQueueResponse,
} from "@sdk/common";
import { BaseResource } from "../core/base-client";

export type {
	AutoDeletePreview as DownloadAutoDeletePreview,
	BulkDownloadsResponse as DownloadBulkResult,
	BulkRefreshItem as DownloadItemResult,
	DownloadsListItem,
	DownloadsListQuery,
	DownloadsListResponse,
	PinDownloadResult,
	SmartDownloadBody,
	SmartDownloadEpisode,
	SmartDownloadLimitQuery,
	SmartDownloadPlan,
	SmartDownloadQueueResponse as SmartDownloadResult,
} from "@sdk/common";

export type DownloadBulkAction = "cancel" | "retry" | "delete";

export class DownloadsClient extends BaseResource {
	list(query?: DownloadsListQuery): Promise<DownloadsListResponse> {
		return this._get("/downloads", { query });
	}

	prepare(body: PrepareDownload): Promise<DownloadJob> {
		return this._post("/downloads/prepare", { body });
	}

	/** Queues every episode of a season; the outcome of each episode comes back in `results`. */
	queueSeason(body: QueueSeasonDownload): Promise<DownloadSeasonQueueResult> {
		return this._post("/downloads/seasons", { body });
	}

	getStatus(jobId: string): Promise<DownloadJob | null> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._get<DownloadJob | null>(`/downloads/${jobId}/status`);
	}

	getFileUrl(jobId: string): string {
		return this.apiUrl(`/downloads/${jobId}/file`).toString();
	}

	/** Downloads the finished MP4 of a completed job; the raw response keeps the attachment headers. */
	getFile(jobId: string): Promise<Response> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._requestRaw(`/downloads/${encodeURIComponent(jobId)}/file`);
	}

	cancel(jobId: string): Promise<{ success: boolean }> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._post<{ success: boolean }>(`/downloads/${jobId}/cancel`, { body: undefined });
	}

	retry(jobId: string): Promise<DownloadJob> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._post<DownloadJob>(`/downloads/${jobId}/retry`, { body: undefined });
	}

	remove(jobId: string): Promise<{ success: boolean }> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._delete<{ success: boolean }>(`/downloads/${jobId}`);
	}

	/** Applies one action to up to 50 of the active profile's jobs; each job reports its own outcome. */
	bulk(body: { action: DownloadBulkAction; jobIds: string[] }): Promise<BulkDownloadsResponse> {
		return this._post("/downloads/bulk", { body });
	}

	/** Previews the smart-download queue of a series without enqueuing anything. */
	getSmartPlan(metadataId: string, query?: SmartDownloadLimitQuery): Promise<SmartDownloadPlan> {
		return this._get(`/downloads/smart/${encodeURIComponent(metadataId)}/plan`, { query });
	}

	/** Queues a bounded FIFO window of a series' remaining episodes. */
	queueSmart(body: SmartDownloadBody): Promise<SmartDownloadQueueResponse> {
		return this._post("/downloads/smart", { body });
	}

	/** Pinned downloads survive the daily watched-retention sweep. */
	pin(jobId: string, pinned: boolean): Promise<PinDownloadResult> {
		return this._put(`/downloads/${encodeURIComponent(jobId)}/pin`, { body: { pinned } });
	}

	getAutoDeletePreview(): Promise<AutoDeletePreview> {
		return this._get("/downloads/auto-delete/preview");
	}
}
