import type { UniversalSearchFilters, UniversalSearchResponse } from "@sdk/common/search";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SearchClient extends BaseResource {
	/** Universal search across titles, people and taxonomy entities. */
	get(query: UniversalSearchFilters, requestOptions?: RequestOptions): Promise<UniversalSearchResponse> {
		return this._get("/search", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
