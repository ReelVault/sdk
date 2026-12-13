import type { MetadataLookupQuery, MetadataProviderConfiguration, MetadataProviderSearchResponse } from "@sdk/common/metadata-providers";

import { BaseResource } from "../core/base-resource";

export class ProvidersClient extends BaseResource {
	list(): Promise<MetadataProviderConfiguration[]> {
		return this._get("/providers");
	}

	/** Searches every enabled metadata provider by title, or looks one external id up at a provider. */
	lookup(query: MetadataLookupQuery): Promise<MetadataProviderSearchResponse[]> {
		return this._get("/lookup/metadata", { query });
	}
}
