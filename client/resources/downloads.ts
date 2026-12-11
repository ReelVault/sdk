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
	SmartDownloadPlan,
	SmartDownloadQueueResponse,
} from "@sdk/common";
import type { SuccessResponse } from "@sdk/common/api";
import { BaseResource } from "../core/base-resource";
import { ReelVaultError } from "../core/errors";

export type DownloadBulkAction = "cancel" | "retry" | "delete";

export class DownloadsClient extends BaseResource {
	list(query?: DownloadsListQuery): Promise<DownloadsListResponse> {
		return this._get("/me/downloads", { query });
	}

	prepare(body: PrepareDownload): Promise<DownloadJob> {
		return this._post("/me/downloads", { body });
	}

	/** Queues every episode of a season; the outcome of each episode comes back in `results`. */
	queueSeason(body: Omit<QueueSeasonDownload, "scope">): Promise<DownloadSeasonQueueResult> {
		return this._post("/me/downloads/bulk-create", { body: { ...body, scope: "season" } });
	}

	/** The job, or `null` when it is missing or belongs to another profile (the server answers `404`). */
	async getStatus(jobId: string): Promise<DownloadJob | null> {
		if (!jobId) throw new Error("jobId is required");
		try {
			return await this._get<DownloadJob>(`/me/downloads/${jobId}`);
		} catch (error) {
			if (error instanceof ReelVaultError && error.status === 404) return null;
			throw error;
		}
	}

	getFileUrl(jobId: string): string {
		return this.apiUrl(`/me/downloads/${jobId}/file`).toString();
	}

	/** Downloads the finished MP4 of a completed job; the raw response keeps the attachment headers. */
	getFile(jobId: string): Promise<Response> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._requestRaw(`/me/downloads/${encodeURIComponent(jobId)}/file`);
	}

	cancel(jobId: string): Promise<SuccessResponse> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._post<{ success: boolean }>(`/me/downloads/${jobId}/cancel`, { body: undefined });
	}

	retry(jobId: string): Promise<DownloadJob> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._post<DownloadJob>(`/me/downloads/${jobId}/retry`, { body: undefined });
	}

	remove(jobId: string): Promise<SuccessResponse> {
		if (!jobId) return Promise.reject(new Error("jobId is required"));

		return this._delete<{ success: boolean }>(`/me/downloads/${jobId}`);
	}

	/** Applies one action to up to 50 of the active profile's jobs; each job reports its own outcome. */
	bulk(body: { action: DownloadBulkAction; jobIds: string[] }): Promise<BulkDownloadsResponse> {
		const payload = { jobIds: body.jobIds };
		if (body.action === "cancel") return this._post("/me/downloads/bulk-cancel", { body: payload });
		if (body.action === "retry") return this._post("/me/downloads/bulk-retry", { body: payload });

		return this._post("/me/downloads/bulk-delete", { body: payload });
	}

	/** Previews the smart-download queue of a series without enqueuing anything. */
	getSmartPlan(metadataId: string, query?: { limit?: number | undefined }): Promise<SmartDownloadPlan> {
		return this._post("/me/downloads/bulk-create", { body: { ...query, metadataId, scope: "next-episodes", dryRun: true } });
	}

	/** Queues a bounded FIFO window of a series' remaining episodes. */
	queueSmart(body: Omit<SmartDownloadBody, "scope" | "dryRun">): Promise<SmartDownloadQueueResponse> {
		return this._post("/me/downloads/bulk-create", { body: { ...body, scope: "next-episodes", dryRun: false } });
	}

	/** Pinned downloads survive the daily watched-retention sweep. */
	pin(jobId: string, pinned: boolean): Promise<PinDownloadResult> {
		return this._put(`/me/downloads/${encodeURIComponent(jobId)}/pin`, { body: { pinned } });
	}

	getAutoDeletePreview(): Promise<AutoDeletePreview> {
		return this._get("/me/downloads/auto-delete/preview");
	}
}
