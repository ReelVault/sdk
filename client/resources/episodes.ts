import type { RefreshScope } from "@sdk/common/catalog-refresh";
import type { BulkResult } from "@sdk/common/contract/bulk";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { EpisodeNeighborsResponse } from "@sdk/common/episode-navigation";
import type { EpisodeByIdQuery, EpisodeByIdResponse, EpisodeListQuery, EpisodeWithRelations } from "@sdk/common/episode.types";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class EpisodesClient extends BaseResource {
	list<F extends string>(
		query?: EpisodeListQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<EpisodeByIdResponse, F>>> {
		return this._get("/episodes", {
			query,
			requestOptions,
		});
	}

	get<F extends string>(
		episodeId: string,
		query?: EpisodeByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<EpisodeByIdResponse, F>> {
		return this._get(`/episodes/${this.segment(episodeId)}`, {
			query,
			requestOptions,
		});
	}

	/** Previous and next episode in the active profile's effective order, across season boundaries and excluding specials per policy. */
	getNeighbors(episodeId: string, requestOptions?: RequestOptions): Promise<EpisodeNeighborsResponse> {
		return this._get(`/episodes/${this.segment(episodeId)}/neighbors`, {
			requestOptions,
		});
	}

	refresh(episodeId: string, scope: RefreshScope = "all", requestOptions?: RequestOptions): Promise<EpisodeWithRelations> {
		return this._post(`/episodes/${this.segment(episodeId)}/refresh`, {
			body: { scope },
			requestOptions,
		});
	}

	refreshImage(episodeId: string, requestOptions?: RequestOptions): Promise<EpisodeWithRelations> {
		return this.refresh(episodeId, "images", requestOptions);
	}

	/** Refreshes several episodes in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(episodeIds: string[], requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/episodes/bulk-refresh", {
			body: { ids: episodeIds },
			requestOptions,
		});
	}
}
