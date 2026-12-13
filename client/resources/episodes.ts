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

export class EpisodesClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & EpisodeFilters & EpisodeSorting,
	): Promise<PaginatedResponse<SelectFields<EpisodeWithRelations, F>>> {
		return this._get("/episodes", { query });
	}

	getById<F extends string>(episodeId: string, query?: EpisodeByIdQuery<F>): Promise<SelectFields<EpisodeByIdResponse, F>> {
		return this._get(`/episodes/${this.segment(episodeId)}`, { query });
	}

	/** Previous and next episode in the active profile's effective order, across season boundaries and excluding specials per policy. */
	getNeighbors(episodeId: string): Promise<EpisodeNeighborsResponse> {
		return this._get(`/episodes/${this.segment(episodeId)}/neighbors`);
	}

	refresh<F extends string>(episodeId: string, scope: RefreshScope = "all"): Promise<SelectFields<EpisodeWithRelations, F>> {
		return this._post(`/episodes/${this.segment(episodeId)}/refresh`, { body: { scope } });
	}

	refreshImage<F extends string>(episodeId: string): Promise<SelectFields<EpisodeWithRelations, F>> {
		return this.refresh(episodeId, "images");
	}

	/** Refreshes several episodes in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(episodeIds: string[]): Promise<BulkRefreshResult> {
		return this._post("/episodes/bulk-refresh", { body: { ids: episodeIds } });
	}
}
