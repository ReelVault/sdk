import type { DownloadJob, DownloadSeasonQueueResult, MyDownloadsResponse, PrepareDownload, QueueSeasonDownload } from "@sdk/common";
import { BaseResource } from "../core/base-client";

export type DownloadBulkAction = "cancel" | "retry" | "delete";

export interface DownloadItemResult {
	id: string;
	ok: boolean;
	code?: string | undefined;
}

export interface DownloadBulkResult {
	results: DownloadItemResult[];
}

/** The bounded FIFO window of a series' remaining episodes. */
export interface SmartDownloadPlan {
	metadataId: string;
	total: number;
	downloaded: number;
	remaining: number;
	progress: string;
	queue: Array<{
		episodeId: string;
		mediaFileId: string;
		seasonNumber: number;
		episodeNumber: number;
	}>;
}

export interface SmartDownloadResult {
	plan: SmartDownloadPlan;
	results: DownloadItemResult[];
}

export interface DownloadAutoDeletePreview {
	count: number;
	retentionDays: number;
}

export class DownloadsClient extends BaseResource {
	list(): Promise<MyDownloadsResponse> {
		return this._get("/downloads");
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
	bulk(body: { action: DownloadBulkAction; jobIds: string[] }): Promise<DownloadBulkResult> {
		return this._post("/downloads/bulk", { body });
	}

	/** Previews the smart-download queue of a series without enqueuing anything. */
	getSmartPlan(metadataId: string, query?: { limit?: number | undefined }): Promise<SmartDownloadPlan> {
		return this._get(`/downloads/smart/${encodeURIComponent(metadataId)}/plan`, { query });
	}

	/** Queues a bounded FIFO window of a series' remaining episodes. */
	queueSmart(body: { metadataId: string; quality?: string | undefined; limit?: number | undefined }): Promise<SmartDownloadResult> {
		return this._post("/downloads/smart", { body });
	}

	/** Pinned downloads survive the daily watched-retention sweep. */
	pin(jobId: string, pinned: boolean): Promise<{ success: boolean; pinned: boolean }> {
		return this._put(`/downloads/${encodeURIComponent(jobId)}/pin`, { body: { pinned } });
	}

	getAutoDeletePreview(): Promise<DownloadAutoDeletePreview> {
		return this._get("/downloads/auto-delete/preview");
	}
}
