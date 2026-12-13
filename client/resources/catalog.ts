import type { CatalogFilterOptions, CatalogFilterOptionsQuery } from "@sdk/common/catalog-options";
import { BaseResource } from "../core/base-resource";

export class CatalogClient extends BaseResource {
	/** Values and global title counts for the catalog filters, computed from the library; `groups` keeps only the requested blocks. */
	getFilterOptions(query?: CatalogFilterOptionsQuery): Promise<Partial<CatalogFilterOptions>> {
		return this._get("/metadata/filter-options", { query });
	}
}
