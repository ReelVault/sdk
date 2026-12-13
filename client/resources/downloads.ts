import type { SuccessResponse } from "@sdk/common/api";
import type { SelectFields } from "@sdk/common/contract/fields";
import type {
	AutoDeletePreview,
	BulkDownloadsResponse,
	DownloadJob,
	DownloadJobQuery,
	DownloadSeasonQueueResult,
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

export type DownloadBulkAction = "cancel" | "retry" | "delete";

export class DownloadsClient extends BaseResource {
	list<F extends string>(query?: DownloadsListQuery<F>): Promise<DownloadsListPage<F>> {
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
	async getStatus<F extends string>(jobId: string, query?: DownloadJobQuery<F>): Promise<SelectFields<DownloadJob, F> | null> {
		try {
			return await this._get<SelectFields<DownloadJob, F>>(`/me/downloads/${this.segment(jobId)}`, { query });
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
	getFile(jobId: string): Promise<Response> {
		return this._requestRaw(`/me/downloads/${this.segment(jobId)}/file`);
	}

	cancel(jobId: string): Promise<SuccessResponse> {
		return this._post<SuccessResponse>(`/me/downloads/${this.segment(jobId)}/cancel`, { body: undefined });
	}

	retry(jobId: string): Promise<DownloadJob> {
		return this._post<DownloadJob>(`/me/downloads/${this.segment(jobId)}/retry`, { body: undefined });
	}

	remove(jobId: string): Promise<void> {
		return this._delete<void>(`/me/downloads/${this.segment(jobId)}`);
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
		return this._put(`/me/downloads/${this.segment(jobId)}/pin`, { body: { pinned } });
	}

	getAutoDeletePreview(): Promise<AutoDeletePreview> {
		return this._get("/me/downloads/auto-delete/preview");
	}
}
