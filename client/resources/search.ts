import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { SearchResult, UniversalSearchFilters, UniversalSearchResponse } from "@sdk/common/search";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SearchClient extends BaseResource {
	/** Universal search across titles, people and taxonomy entities. `fields` projects each hit to the asked properties. */
	get<F extends string = string>(
		query: Omit<UniversalSearchFilters, "fields"> & FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<Omit<UniversalSearchResponse, "data"> & { data: Array<SelectFields<SearchResult, F>> }> {
		return this._get("/search", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
