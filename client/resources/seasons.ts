import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/contract/pagination";
import type { Season, SeasonByIdQuery, SeasonByIdResponse, SeasonFilters, SeasonSorting } from "@sdk/common/season.types";
import { BaseResource } from "../core/base-resource";

export class SeasonsClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & SeasonFilters & SeasonSorting,
	): Promise<PaginatedResponse<SelectFields<Season, F>>> {
		return this._get("/seasons", { query });
	}

	getById<F extends string>(seasonId: string, query?: SeasonByIdQuery<F>): Promise<SelectFields<SeasonByIdResponse, F>> {
		return this._get(`/seasons/${this.segment(seasonId)}`, { query });
	}
}
