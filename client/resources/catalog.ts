import type { CatalogFilterOptions, CatalogFilterOptionsQuery } from "@sdk/common/catalog-options";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class CatalogClient extends BaseResource {
	/** Values and global title counts for the catalog filters, computed from the library; `groups` keeps only the requested blocks. */
	getFilterOptions(query?: CatalogFilterOptionsQuery, requestOptions?: RequestOptions): Promise<Partial<CatalogFilterOptions>> {
		return this._get("/metadata/filter-options", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
