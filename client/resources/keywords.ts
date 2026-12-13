import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Keyword, KeywordFilters, KeywordSorting } from "@sdk/common/keyword.types";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/contract/pagination";
import { BaseResource } from "../core/base-resource";

export class KeywordsClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & KeywordFilters & KeywordSorting,
	): Promise<PaginatedResponse<SelectFields<Keyword, F>>> {
		return this._get("/keywords", { query });
	}

	getById<F extends string>(keywordId: string, query?: FieldsQuery<F>): Promise<SelectFields<Keyword, F>> {
		return this._get(`/keywords/${this.segment(keywordId)}`, { query });
	}
}
