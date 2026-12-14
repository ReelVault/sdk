import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery } from "@sdk/common/contract/pagination";
import type { Season, SeasonByIdQuery, SeasonByIdResponse, SeasonFilters, SeasonSorting } from "@sdk/common/season.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SeasonsClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & SeasonFilters & SeasonSorting,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<Season, F>>> {
		return this._get("/seasons", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(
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
