import type { BulkResult } from "@sdk/common/contract/bulk";
import type { Page } from "@sdk/common/contract/page";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type {
	CreateSubtitleRequest,
	Subtitle,
	SubtitleFilters,
	SubtitleLookupQuery,
	SubtitleProviderDownloadRequest,
	SubtitleProviderInfo,
	SubtitleProviderSearchResponse,
	SubtitleSorting,
	UpdateSubtitleRequest,
} from "@sdk/common/subtitles";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SubtitlesClient extends BaseResource {
	getAll(query?: PaginationQuery & SubtitleFilters & SubtitleSorting, requestOptions?: RequestOptions): Promise<Page<Subtitle>> {
		return this._get(`/subtitles`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Stores an SRT, WebVTT or ASS file as an external subtitle track of the media file (admin). */
	upload(
		body: { mediaFileId: string; language: string; label?: string | undefined; file: Blob; fileName: string },
		requestOptions?: RequestOptions,
	): Promise<Subtitle> {
		const form = new FormData();
		form.set("mediaFileId", body.mediaFileId);
		form.set("language", body.language);
		if (body.label !== undefined) form.set("label", body.label);
		form.set("file", body.file, body.fileName);

		return this._post("/subtitles", {
			body: form,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	create(body: CreateSubtitleRequest, requestOptions?: RequestOptions): Promise<Subtitle> {
		return this._post(`/subtitles`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById(id: string, requestOptions?: RequestOptions): Promise<Subtitle> {
		return this._get(`/subtitles/${this.segment(id)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update(id: string, body: UpdateSubtitleRequest, requestOptions?: RequestOptions): Promise<Subtitle> {
		return this._patch(`/subtitles/${this.segment(id)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	delete(id: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/subtitles/${this.segment(id)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes several subtitles one after another; the outcome of each id comes back in `results`. */
	bulkDelete(subtitleIds: string[], requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/subtitles/bulk-delete", {
			body: { ids: subtitleIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listProviders(requestOptions?: RequestOptions): Promise<SubtitleProviderInfo[]> {
		return this._get("/subtitle-providers", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Turns a subtitle provider on or off (admin). */
	setProviderEnabled(providerId: string, enabled: boolean, requestOptions?: RequestOptions): Promise<SubtitleProviderInfo> {
		return this._patch(`/subtitle-providers/${this.segment(providerId)}`, {
			body: { enabled },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Searches the installed subtitle providers for a media file. */
	lookup(query: SubtitleLookupQuery, requestOptions?: RequestOptions): Promise<SubtitleProviderSearchResponse[]> {
		return this._get("/lookup/subtitles", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	downloadFromProvider(body: SubtitleProviderDownloadRequest, requestOptions?: RequestOptions): Promise<Subtitle> {
		return this._post("/subtitles", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getContent(id: string, requestOptions?: RequestOptions): Promise<string> {
		return this._get(`/subtitles/${this.segment(id)}/content`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
