import type { CatalogFilterOptions } from "@sdk/common";
import { BaseResource } from "../core/base-resource";

export class CatalogClient extends BaseResource {
	/** Values and global title counts for every catalog filter, computed from the library. */
	getFilterOptions(): Promise<CatalogFilterOptions> {
		return this._get("/metadata/filter-options");
	}
}
