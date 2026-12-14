import type { SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { SeasonByIdQuery, SeasonByIdResponse, SeasonListItem, SeasonListQuery } from "@sdk/common/season.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SeasonsClient extends BaseResource {
	/** Each season row; `include: ["progress"]` adds the active profile's watched/total counts for the season. */
	list<F extends string>(query?: SeasonListQuery<F>, requestOptions?: RequestOptions): Promise<Page<SelectFields<SeasonListItem, F>>> {
		return this._get("/seasons", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	get<F extends string>(
		seasonId: string,
		query?: SeasonByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<SeasonByIdResponse, F>> {
		return this._get(`/seasons/${this.segment(seasonId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
