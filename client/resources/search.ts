import type { FieldsQuery } from "@sdk/common/contract/fields";
import type { SearchResponse, UniversalSearchFilters } from "@sdk/common/search";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SearchClient extends BaseResource {
	/** Universal search across titles, people and taxonomy entities. `fields` projects each hit to the asked properties. */
	get<F extends string = string>(
		query: Omit<UniversalSearchFilters, "fields"> & FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SearchResponse<F>> {
		return this._get("/search", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
