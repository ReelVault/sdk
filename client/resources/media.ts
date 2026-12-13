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
import type { RequestOptions } from "../core/types";

export interface MarkerExportQuery {
	type?: MediaMarkerType | undefined;
	source?: MediaMarkerSource | undefined;
	q?: string | undefined;
}

export class MediaFileClient extends BaseResource {
	getAll<F extends string>(
		query?: MediaFileListQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<MediaFileListItem, F>>> {
		return this._get("/media-files", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(
		mediaFileId: string,
		query?: MediaFileByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<MediaFileByIdResponse, F>> {
		return this._get(`/media-files/${this.segment(mediaFileId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getArtifacts(mediaFileId: string, requestOptions?: RequestOptions): Promise<PlaybackArtifact[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/artifacts`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * The raw artifact response, like `downloads.getFile`: headers are kept
	 * and the body is the caller's to read (`text()` for VTT or JSON,
	 * `blob()`/`arrayBuffer()` for binary artifacts). The request timeout
	 * covers the headers only — no deadline bounds the body read afterwards.
	 */
	getArtifact(mediaFileId: string, artifactId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/media-files/${this.segment(mediaFileId)}/artifacts/${this.segment(artifactId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Container chapters in playback order, separate from intro/credits markers. */
	getChapters(mediaFileId: string, requestOptions?: RequestOptions): Promise<MediaChapter[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/chapters`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Downloads all matching markers as NDJSON; the raw response keeps the attachment headers. */
	exportMarkers(query?: MarkerExportQuery, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/markers/export", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Replaces the markers of every media file named in an NDJSON body (sent as text/plain). */
	importMarkers(ndjson: string, requestOptions?: RequestOptions): Promise<MarkerImportResult> {
		return this._post("/markers/import", {
			body: ndjson,
			headers: this.mergeCallHeaders({ "content-type": "text/plain; charset=utf-8" }, requestOptions?.headers),
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
		});
	}

	getAllMarkers(
		query?: MediaMarkerFilters & { page?: number; limit?: number },
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<MediaMarker>> {
		return this._get("/markers", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getMarkers(mediaFileId: string, requestOptions?: RequestOptions): Promise<MediaMarker[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/markers`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	setMarkers(mediaFileId: string, markers: readonly CreateMediaMarker[], requestOptions?: RequestOptions): Promise<MediaMarker[]> {
		// Marker ranges are the server's call — an end that is not after its start answers with the server's problem details.
		return this._post(`/media-files/${this.segment(mediaFileId)}/markers`, {
			body: { markers },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteMarkers(mediaFileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/media-files/${this.segment(mediaFileId)}/markers`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refresh(mediaFileId: string, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/refresh`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	scan(mediaFileId: string, options?: { durationSeconds?: number | null }, requestOptions?: RequestOptions): Promise<MediaFileScanResult> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/verify`, {
			body: options,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshAll(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/media-files/bulk-refresh", {
			body: { all: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes several media file records in turn; a delete held back by active streams needs `force`. */
	bulkDelete(
		mediaFileIds: string[],
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<BulkDeleteResult> {
		return this._post("/media-files/bulk-delete", {
			body: { ids: mediaFileIds, force: options.force },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues a technical refresh for several media files in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(mediaFileIds: string[], requestOptions?: RequestOptions): Promise<BulkRefreshResult> {
		return this._post("/media-files/bulk-refresh", {
			body: { ids: mediaFileIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update<F extends string>(
		mediaFileId: string,
		body: UpdateMediaFile,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<MediaFileWithRelation, F>> {
		return this._patch(`/media-files/${this.segment(mediaFileId)}`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	reassign<F extends string>(
		mediaFileId: string,
		body: ReassignMediaFile,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<MediaFileWithRelation, F>> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/reassign`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	delete(mediaFileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/media-files/${this.segment(mediaFileId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
