import type { BulkResult } from "@sdk/common/contract/bulk";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { MediaChapter } from "@sdk/common/media-chapters";
import type {
	MediaFileByIdQuery,
	MediaFileByIdResponse,
	MediaFileListItem,
	MediaFileListQuery,
	MediaFileScanBody,
	MediaFileWithRelation,
	ReassignMediaFile,
	UpdateMediaFile,
} from "@sdk/common/media-file.types";
import type {
	CreateMediaMarker,
	MarkerImportResult,
	MediaMarker,
	MediaMarkerFilters,
	MediaMarkerListQuery,
} from "@sdk/common/media-markers";
import type { MediaFileScanResult } from "@sdk/common/operation-results";
import type { PlaybackArtifact } from "@sdk/common/playback-artifacts";
import type { OperationQueuedResponse } from "@sdk/common/workers";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

/** Compatibility alias: the marker export filters are the shared {@link MediaMarkerFilters}. */
export type MarkerExportQuery = MediaMarkerFilters;

export class MediaFileClient extends BaseResource {
	list<F extends string>(
		query?: MediaFileListQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<MediaFileListItem, F>>> {
		return this._get("/media-files", {
			query,
			requestOptions,
		});
	}

	get<F extends string>(
		mediaFileId: string,
		query?: MediaFileByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<MediaFileByIdResponse, F>> {
		return this._get(`/media-files/${this.segment(mediaFileId)}`, {
			query,
			requestOptions,
		});
	}

	listArtifacts(mediaFileId: string, requestOptions?: RequestOptions): Promise<PlaybackArtifact[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/artifacts`, {
			requestOptions,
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
			requestOptions,
		});
	}

	/** Container chapters in playback order, separate from intro/credits markers. */
	listChapters(mediaFileId: string, requestOptions?: RequestOptions): Promise<MediaChapter[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/chapters`, {
			requestOptions,
		});
	}

	/** Downloads all matching markers as NDJSON; the raw response keeps the attachment headers. */
	exportMarkers(query?: MediaMarkerFilters, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw("/markers/export", {
			query,
			requestOptions,
		});
	}

	/** Replaces the markers of every media file named in an NDJSON body (sent as text/plain). */
	importMarkers(ndjson: string, requestOptions?: RequestOptions): Promise<MarkerImportResult> {
		return this._post("/markers/import", {
			body: ndjson,
			headers: { "content-type": "text/plain; charset=utf-8" },
			requestOptions,
		});
	}

	listMarkers(query?: MediaMarkerListQuery, requestOptions?: RequestOptions): Promise<Page<MediaMarker>> {
		return this._get("/markers", {
			query,
			requestOptions,
		});
	}

	listMarkersForMediaFile(mediaFileId: string, requestOptions?: RequestOptions): Promise<MediaMarker[]> {
		return this._get(`/media-files/${this.segment(mediaFileId)}/markers`, {
			requestOptions,
		});
	}

	updateMarkers(mediaFileId: string, markers: readonly CreateMediaMarker[], requestOptions?: RequestOptions): Promise<MediaMarker[]> {
		// Marker ranges are the server's call — an end that is not after its start answers with the server's problem details.
		return this._post(`/media-files/${this.segment(mediaFileId)}/markers`, {
			body: { markers },
			requestOptions,
		});
	}

	deleteMarkers(mediaFileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/media-files/${this.segment(mediaFileId)}/markers`, {
			requestOptions,
		});
	}

	refresh(mediaFileId: string, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/refresh`, {
			body: undefined,
			requestOptions,
		});
	}

	scan(mediaFileId: string, options?: MediaFileScanBody, requestOptions?: RequestOptions): Promise<MediaFileScanResult> {
		return this._post(`/media-files/${this.segment(mediaFileId)}/verify`, {
			body: options,
			requestOptions,
		});
	}

	bulkRefreshAll(requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post("/media-files/bulk-refresh", {
			body: { all: true },
			requestOptions,
		});
	}

	/** Removes several media file records in turn; a delete held back by active streams needs `force`. */
	bulkDelete(mediaFileIds: string[], options: { force?: boolean | undefined } = {}, requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/media-files/bulk-delete", {
			body: { ids: mediaFileIds, force: options.force },
			requestOptions,
		});
	}

	/** Queues a technical refresh for several media files in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(mediaFileIds: string[], requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/media-files/bulk-refresh", {
			body: { ids: mediaFileIds },
			requestOptions,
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
			requestOptions,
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
			requestOptions,
		});
	}

	delete(mediaFileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/media-files/${this.segment(mediaFileId)}`, {
			requestOptions,
		});
	}
}
