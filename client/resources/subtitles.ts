import type { PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
import type {
	BulkSubtitleDeleteResult,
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

export class SubtitlesClient extends BaseResource {
	getAll(query?: PaginationQuery & SubtitleFilters & SubtitleSorting): Promise<PaginatedResponse<Subtitle>> {
		return this._get(`/subtitles`, { query });
	}

	/** Stores an SRT, WebVTT or ASS file as an external subtitle track of the media file (admin). */
	upload(body: { mediaFileId: string; language: string; label?: string | undefined; file: Blob; fileName: string }): Promise<Subtitle> {
		const form = new FormData();
		form.set("mediaFileId", body.mediaFileId);
		form.set("language", body.language);
		if (body.label !== undefined) form.set("label", body.label);
		form.set("file", body.file, body.fileName);

		return this._post("/subtitles/upload", { body: form });
	}

	create(body: CreateSubtitleRequest): Promise<Subtitle> {
		return this._post(`/subtitles`, { body });
	}

	getById(id: string): Promise<Subtitle> {
		return this._get(`/subtitles/${this.segment(id)}`);
	}

	update(id: string, body: UpdateSubtitleRequest): Promise<Subtitle> {
		return this._patch(`/subtitles/${this.segment(id)}`, { body });
	}

	delete(id: string): Promise<void> {
		return this._delete<void>(`/subtitles/${this.segment(id)}`);
	}

	/** Removes several subtitles one after another; the outcome of each id comes back in `results`. */
	bulkDelete(subtitleIds: string[]): Promise<BulkSubtitleDeleteResult> {
		return this._post("/subtitles/bulk-delete", { body: { ids: subtitleIds } });
	}

	listProviders(): Promise<SubtitleProviderInfo[]> {
		return this._get("/subtitle-providers");
	}

	/** Turns a subtitle provider on or off (admin). */
	setProviderEnabled(providerId: string, enabled: boolean): Promise<SubtitleProviderInfo> {
		return this._patch(`/subtitle-providers/${this.segment(providerId)}`, { body: { enabled } });
	}

	/** Searches the installed subtitle providers for a media file. */
	lookup(query: SubtitleLookupQuery): Promise<SubtitleProviderSearchResponse[]> {
		return this._get("/lookup/subtitles", { query });
	}

	downloadFromProvider(providerId: string, body: SubtitleProviderDownloadRequest): Promise<Subtitle> {
		return this._post(`/subtitles/providers/${this.segment(providerId)}/download`, { body });
	}

	getContent(id: string): Promise<string> {
		return this._get(`/subtitles/${this.segment(id)}/content`);
	}
}
