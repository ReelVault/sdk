import type { BulkDeleteResult } from "@sdk/common/bulk-delete";
import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse } from "@sdk/common/contract/pagination";
import type { MediaChapter } from "@sdk/common/media-chapters";
import type {
	MediaFileByIdQuery,
	MediaFileByIdResponse,
	MediaFileListItem,
	MediaFileListQuery,
	MediaFileWithRelation,
	ReassignMediaFile,
	UpdateMediaFile,
} from "@sdk/common/media-file.types";
import type {
	CreateMediaMarker,
	MarkerImportResult,
	MediaMarker,
	MediaMarkerFilters,
	MediaMarkerSource,
	MediaMarkerType,
} from "@sdk/common/media-markers";
import type { MediaFileScanResult } from "@sdk/common/operation-results";
import type { PlaybackArtifact } from "@sdk/common/playback-artifacts";
import type { OperationQueuedResponse } from "@sdk/common/workers";
import { BaseResource } from "../core/base-resource";
import { ReelVaultValidationError } from "../core/errors";

export interface MarkerExportQuery {
	type?: MediaMarkerType | undefined;
	source?: MediaMarkerSource | undefined;
	q?: string | undefined;
}

export class MediaFileClient extends BaseResource {
	getAll<F extends string>(query?: MediaFileListQuery<F>): Promise<PaginatedResponse<SelectFields<MediaFileListItem, F>>> {
		return this._get("/media-files", { query });
	}

	getById<F extends string>(mediaFileId: string, query?: MediaFileByIdQuery<F>): Promise<SelectFields<MediaFileByIdResponse, F>> {
		return this._get(`/media-files/${this.segment(mediaFileId)}`, { query });
	}

	getArtifacts(mediaFileId: string): Promise<PlaybackArtifact[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/artifacts`);
	}

	getArtifact(mediaFileId: string, artifactId: string): Promise<Blob | string> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/artifacts/${this.segment(artifactId)}`);
	}

	/** Container chapters in playback order, separate from intro/credits markers. */
	getChapters(mediaFileId: string): Promise<MediaChapter[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/chapters`);
	}

	/** Downloads all matching markers as NDJSON; the raw response keeps the attachment headers. */
	exportMarkers(query?: MarkerExportQuery): Promise<Response> {
		return this._requestRaw("/media-files/markers/export", { query });
	}

	/** Replaces the markers of every media file named in an NDJSON body (sent as text/plain). */
	importMarkers(ndjson: string): Promise<MarkerImportResult> {
		return this._post("/media-files/markers/import", { body: ndjson, headers: { "content-type": "text/plain; charset=utf-8" } });
	}

	getAllMarkers(query?: MediaMarkerFilters & { page?: number; limit?: number }): Promise<PaginatedResponse<MediaMarker>> {
		return this._get("/media-files/markers", { query });
	}

	getMarkers(mediaFileId: string): Promise<MediaMarker[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/markers`);
	}

	setMarkers(mediaFileId: string, markers: readonly CreateMediaMarker[]): Promise<MediaMarker[]> {
		try {
			assertValidMarkers(markers);
		} catch (error) {
			return Promise.reject(error);
		}

		return this._post(`/media-files/${this.segment(mediaFileId)}/markers`, { body: { markers } });
	}

	deleteMarkers(mediaFileId: string): Promise<void> {
		return this._delete<void>(`/media-files/${this.segment(mediaFileId)}/markers`);
	}

	refresh(mediaFileId: string): Promise<OperationQueuedResponse> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/refresh`, { body: undefined });
	}

	scan(mediaFileId: string, options?: { durationSeconds?: number | null }): Promise<MediaFileScanResult> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/verify`, { body: options });
	}

	refreshAll(): Promise<OperationQueuedResponse> {
		return this._post("/media-files/bulk-refresh", { body: { all: true } });
	}

	/** Removes several media file records in turn; a delete held back by active streams needs `force`. */
	bulkDelete(mediaFileIds: string[], options: { force?: boolean | undefined } = {}): Promise<BulkDeleteResult> {
		return this._post("/media-files/bulk-delete", { body: { ids: mediaFileIds, force: options.force } });
	}

	/** Queues a technical refresh for several media files in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(mediaFileIds: string[]): Promise<BulkRefreshResult> {
		return this._post("/media-files/bulk-refresh", { body: { ids: mediaFileIds } });
	}

	update<F extends string>(
		mediaFileId: string,
		body: UpdateMediaFile,
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MediaFileWithRelation, F>> {
		return this._patch(`/media-files/${this.segment(mediaFileId)}`, { body, query });
	}

	reassign<F extends string>(
		mediaFileId: string,
		body: ReassignMediaFile,
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MediaFileWithRelation, F>> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/reassign`, { body, query });
	}

	delete(mediaFileId: string): Promise<void> {
		return this._delete<void>(`/media-files/${this.segment(mediaFileId)}`);
	}
}

function assertValidMarkers(markers: readonly CreateMediaMarker[]): void {
	const errors: Array<{ path: string; message: string; value: unknown }> = [];
	markers.forEach((marker, index) => {
		if (marker.type !== "highlight" && typeof marker.endSeconds === "number" && marker.endSeconds <= marker.startSeconds) {
			errors.push({
				path: `/markers/${index}/endSeconds`,
				message: "End time must be greater than start time (except for highlights).",
				value: marker.endSeconds,
			});
		}
	});
	if (errors.length > 0) {
		throw new ReelVaultValidationError(errors, { method: "POST", url: "/media-files/:mediaFileId/markers" });
	}
}
