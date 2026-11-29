import type { UniversalSearchFilters, UniversalSearchResponse } from "@sdk/common/search";
import { BaseResource } from "../core/base-resource";

export class SearchClient extends BaseResource {
	/** Universal search across titles, people and taxonomy entities. */
	get(query: UniversalSearchFilters): Promise<UniversalSearchResponse> {
		return this._get("/search", { query });
	}
}
