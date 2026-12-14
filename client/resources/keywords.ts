import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery } from "@sdk/common/contract/pagination";
import type { Keyword, KeywordFilters, KeywordSorting } from "@sdk/common/keyword.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class KeywordsClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & KeywordFilters & KeywordSorting,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<Keyword, F>>> {
		return this._get("/keywords", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(keywordId: string, query?: FieldsQuery<F>, requestOptions?: RequestOptions): Promise<SelectFields<Keyword, F>> {
		return this._get(`/keywords/${this.segment(keywordId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
