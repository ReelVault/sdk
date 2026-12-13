import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { RefreshScope } from "@sdk/common/catalog-refresh";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/contract/pagination";
import type {
	EpisodeByIdQuery,
	EpisodeByIdResponse,
	EpisodeFilters,
	EpisodeSorting,
	EpisodeWithRelations,
} from "@sdk/common/episode.types";
import type { EpisodeNeighborsResponse } from "@sdk/common/episode-navigation";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class EpisodesClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & EpisodeFilters & EpisodeSorting,
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<EpisodeWithRelations, F>>> {
		return this._get("/episodes", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(
		episodeId: string,
		query?: EpisodeByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<EpisodeByIdResponse, F>> {
		return this._get(`/episodes/${this.segment(episodeId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Previous and next episode in the active profile's effective order, across season boundaries and excluding specials per policy. */
	getNeighbors(episodeId: string, requestOptions?: RequestOptions): Promise<EpisodeNeighborsResponse> {
		return this._get(`/episodes/${this.segment(episodeId)}/neighbors`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refresh<F extends string>(
		episodeId: string,
		scope: RefreshScope = "all",
		requestOptions?: RequestOptions,
	): Promise<SelectFields<EpisodeWithRelations, F>> {
		return this._post(`/episodes/${this.segment(episodeId)}/refresh`, {
			body: { scope },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshImage<F extends string>(episodeId: string, requestOptions?: RequestOptions): Promise<SelectFields<EpisodeWithRelations, F>> {
		return this.refresh(episodeId, "images", requestOptions);
	}

	/** Refreshes several episodes in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(episodeIds: string[], requestOptions?: RequestOptions): Promise<BulkRefreshResult> {
		return this._post("/episodes/bulk-refresh", {
			body: { ids: episodeIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
