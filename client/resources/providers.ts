import type { MetadataLookupQuery, MetadataProviderConfiguration, MetadataProviderSearchResponse } from "@sdk/common/metadata-providers";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class ProvidersClient extends BaseResource {
	list(requestOptions?: RequestOptions): Promise<MetadataProviderConfiguration[]> {
		return this._get("/providers", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Searches every enabled metadata provider by title, or looks one external id up at a provider. */
	lookup(query: MetadataLookupQuery, requestOptions?: RequestOptions): Promise<MetadataProviderSearchResponse[]> {
		return this._get("/lookup/metadata", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
