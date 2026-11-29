import type { DetailsViewSection, FacetName, FacetQuery, FacetResults, MetadataDetailsView, MetadataDetailsViewQuery } from "@sdk/common";
import type { BulkDeleteResult } from "@sdk/common/bulk-delete";
import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { FieldsQuery, SelectFields } from "@sdk/common/fields";
import type { GlobalSearchResponse, MetadataStatusesResponse } from "@sdk/common/metadata";
import type { MetadataFilters, MetadataGrouping, MetadataSorting, MetadataWithRelation, UpdateMetadata } from "@sdk/common/metadata.types";
import type { MetadataImageOption, SelectMetadataImage } from "@sdk/common/metadata-images";
import type { CursorPaginatedResponse, CursorPaginationQuery, PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import type { AddTitleHistoryEntry, TitleHistoryQuery, TitleHistoryResponse } from "@sdk/common/title-history.types";
import { BaseResource } from "../core/base-client";

export type { DetailsViewSection, MetadataDetailsView, MetadataDetailsViewQuery } from "@sdk/common";

/** One episode of a series in the active profile's effective order. */
export interface EpisodeReference {
	episodeId: string;
	mediaFileId: string | null;
	title: string | null;
	seasonNumber: number;
	episodeNumber: number;
	available: boolean;
	resumePositionSeconds: number | null;
}

export interface SeriesProgress {
	metadataId: string;
	watched: number;
	total: number;
	percent: number;
	nextEpisode: EpisodeReference | null;
	lastWatchedEpisode: EpisodeReference | null;
}

export interface UpNextEntry extends EpisodeReference {
	reason: string;
}

export interface UpNextResponse {
	data: UpNextEntry[];
}

export interface EpisodeNeighbors {
	metadataId: string;
	episodeId: string;
	previous: EpisodeReference | null;
	next: EpisodeReference | null;
}

export class MetadataClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & MetadataFilters & MetadataSorting & MetadataGrouping & FacetQuery,
	): Promise<CursorPaginatedResponse<SelectFields<MetadataWithRelation, F>>> {
		return this._get("/metadata", { query });
	}

	/** Facet counts for the supplied filters; each facet ignores its own filter. */
	getFacets<F extends FacetName>(query: MetadataFilters & FacetQuery<F>): Promise<FacetResults>;
	/** Unknown names are dropped by the server, so older callers can still send dynamic facets. */
	getFacets(query: MetadataFilters & FacetQuery): Promise<FacetResults>;
	getFacets(query: MetadataFilters & FacetQuery): Promise<FacetResults> {
		return this._get("/metadata/facets", { query });
	}

	getById<F extends string>(metadataId: string, query?: FieldsQuery<F>): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._get(`/metadata/${metadataId}`, { query });
	}

	/** `fields` projects only `metadata` and `similar` items; `include` selects sections (all when omitted). */
	getDetailsView<F extends string = string, I extends DetailsViewSection = DetailsViewSection>(
		metadataId: string,
		query?: MetadataDetailsViewQuery<I> & FieldsQuery<F>,
	): Promise<MetadataDetailsView<F, I>> {
		return this._get(`/metadata/${metadataId}/details-view`, { query });
	}

	/** Viewings of this title for the active profile, newest first, with its play counters. */
	getHistory(metadataId: string, query?: TitleHistoryQuery): Promise<TitleHistoryResponse> {
		return this._get(`/metadata/${encodeURIComponent(metadataId)}/history`, { query });
	}

	/** Records a completed viewing; repeating the same day and media file is a no-op. */
	addHistory(metadataId: string, body: AddTitleHistoryEntry): Promise<{ success: true }> {
		return this._post(`/metadata/${encodeURIComponent(metadataId)}/history`, { body });
	}

	/** Removes one of the active profile's own viewing rows of this title. */
	deleteHistory(metadataId: string, historyId: string): Promise<{ success: true }> {
		return this._delete(`/metadata/${encodeURIComponent(metadataId)}/history/${encodeURIComponent(historyId)}`);
	}

	update<F extends string>(
		metadataId: string,
		body: UpdateMetadata,
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._patch(`/metadata/${metadataId}`, { body, query });
	}

	rematch<F extends string>(
		metadataId: string,
		body: { providerId: string; externalId: string; overwriteLocked?: boolean | undefined },
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._post(`/metadata/${metadataId}/rematch`, { body, query });
	}

	/** Links an additional provider and re-aggregates without replacing the primary provider. */
	linkProvider<F extends string>(
		metadataId: string,
		body: { providerId: string; externalId: string },
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._post(`/metadata/${metadataId}/providers`, { body, query });
	}

	getImageOptions(metadataId: string): Promise<MetadataImageOption[]> {
		return this._get(`/metadata/${metadataId}/images/options`);
	}

	selectImage(metadataId: string, body: SelectMetadataImage): Promise<{ success: boolean }> {
		return this._post(`/metadata/${metadataId}/images/select`, { body });
	}

	uploadImage(metadataId: string, type: "poster" | "backdrop", file: Blob): Promise<{ success: boolean }> {
		const body = new FormData();
		body.set("type", type);
		body.set("file", file, `${type}.upload`);

		return this._post(`/metadata/${metadataId}/images/upload`, { body });
	}

	refreshImages(metadataId: string, body?: { force?: boolean }): Promise<{ success: boolean }> {
		return this._post(`/metadata/${metadataId}/refresh-images`, { body });
	}

	/** Removes several titles in turn; a delete held back by active streams needs `force`. */
	bulkDelete(metadataIds: string[], options: { force?: boolean | undefined } = {}): Promise<BulkDeleteResult> {
		return this._post("/metadata/bulk-delete", { body: { ids: metadataIds, force: options.force } });
	}

	/** Force-refreshes the artwork of several titles in turn; the outcome of each id comes back in `results`. */
	bulkRefreshImages(metadataIds: string[]): Promise<BulkRefreshResult> {
		return this._post("/metadata/bulk-refresh-images", { body: { ids: metadataIds } });
	}

	merge(metadataId: string, sourceMetadataId: string): Promise<{ success: true; targetId: string }> {
		return this._post(`/metadata/${metadataId}/merge`, { body: { sourceMetadataId } });
	}

	delete(metadataId: string): Promise<{ success: boolean }> {
		return this._delete(`/metadata/${metadataId}`);
	}

	getSimilar<F extends string>(
		metadataId: string,
		query?: PaginationQuery & FieldsQuery<F>,
	): Promise<PaginatedResponse<SelectFields<MetadataWithRelation, F>>> {
		return this._get(`/metadata/${metadataId}/similar`, { query });
	}

	searchGlobal(query: string, limit = 6): Promise<GlobalSearchResponse> {
		return this._get("/metadata/search/global", { query: { q: query, limit } });
	}

	/** Distinct catalog statuses, for the status filter. */
	getStatuses(): Promise<MetadataStatusesResponse> {
		return this._get("/metadata/statuses");
	}

	/** Next few episodes of a series in the effective order, with the active profile's Next Up rules applied. */
	getUpNext(metadataId: string, query?: { limit?: number | undefined }): Promise<UpNextResponse> {
		return this._get(`/metadata/${encodeURIComponent(metadataId)}/up-next`, { query });
	}

	/** Watched/total episode counts and the next and last watched episodes of a series. */
	getProgress(metadataId: string): Promise<SeriesProgress> {
		return this._get(`/metadata/${encodeURIComponent(metadataId)}/progress`);
	}

	/** Previous and next episode across season boundaries, excluding specials per the profile's policy. */
	getEpisodeNeighbors(metadataId: string, episodeId: string): Promise<EpisodeNeighbors> {
		return this._get(`/metadata/${encodeURIComponent(metadataId)}/episodes/${encodeURIComponent(episodeId)}/neighbors`);
	}
}
