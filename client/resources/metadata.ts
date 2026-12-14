import type { MetadataMergeResult } from "@sdk/common/admin-merge-split";
import type { SuccessResponse } from "@sdk/common/api";
import type { BulkDeleteResult } from "@sdk/common/bulk-delete";
import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { FieldsQuery } from "@sdk/common/contract/fields";
import type { FacetName, FacetQuery } from "@sdk/common/contract/filters";
import type { FacetResults } from "@sdk/common/contract/page";
import type { CursorPaginationQuery, PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
import type { DiscoverMetadata } from "@sdk/common/discover.types";
import type { UpNextResponse } from "@sdk/common/episode-navigation";
import type {
	CreateMetadata,
	MetadataByIdQuery,
	MetadataByIdResponse,
	MetadataFilters,
	MetadataGrouping,
	MetadataImageTypesQuery,
	MetadataListInclude,
	MetadataListItem,
	MetadataRefreshBody,
	MetadataSorting,
	UpdateMetadata,
} from "@sdk/common/metadata.types";
import type { MetadataImageOption, MetadataImageType, SelectMetadataImage } from "@sdk/common/metadata-images";
import type { MetadataState } from "@sdk/common/metadata-state";
import type { OperationQueuedResponse } from "@sdk/common/workers";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export type UpNextEntry = UpNextResponse["data"][number];

export class MetadataClient extends BaseResource {
	/** The core row by default, projected by `fields`; each `include` value adds only its own fragment (`state`, `actions`, `images`, `genres` or `rating`). Facet counts are `getFacets`. */
	getAll<F extends string>(
		query?: CursorPaginationQuery &
			FieldsQuery<F> &
			MetadataFilters &
			MetadataSorting &
			MetadataGrouping &
			MetadataImageTypesQuery & { include?: MetadataListInclude[] | undefined },
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<MetadataListItem<F>>> {
		return this._get("/metadata", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Facet counts for the supplied filters; each facet ignores its own filter. */
	getFacets<F extends FacetName>(query: MetadataFilters & FacetQuery<F>, requestOptions?: RequestOptions): Promise<FacetResults>;
	/** Unknown names are dropped by the server, so older callers can still send dynamic facets. */
	getFacets(query: MetadataFilters & FacetQuery, requestOptions?: RequestOptions): Promise<FacetResults>;
	getFacets(query: MetadataFilters & FacetQuery, requestOptions?: RequestOptions): Promise<FacetResults> {
		return this._get("/metadata/facets", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The core row always, projected by `fields`; each `include` fragment and the new-content call-outs ride in full. */
	getById<F extends string>(
		metadataId: string,
		query?: MetadataByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<MetadataByIdResponse<F>> {
		return this._get(`/metadata/${this.segment(metadataId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Creates a title (admin only); the route answers 201 with the created title and its relations. */
	create<F extends string>(body: CreateMetadata, query?: FieldsQuery<F>, requestOptions?: RequestOptions): Promise<DiscoverMetadata<F>> {
		return this._post("/metadata", {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update<F extends string>(
		metadataId: string,
		body: UpdateMetadata,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<DiscoverMetadata<F>> {
		return this._patch(`/metadata/${this.segment(metadataId)}`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	rematch<F extends string>(
		metadataId: string,
		body: { providerId: string; externalId: string; overwriteLocked?: boolean | undefined },
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<DiscoverMetadata<F>> {
		return this._post(`/metadata/${this.segment(metadataId)}/rematch`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Links an additional provider and re-aggregates without replacing the primary provider. */
	linkProvider<F extends string>(
		metadataId: string,
		body: { providerId: string; externalId: string },
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<DiscoverMetadata<F>> {
		return this._post(`/metadata/${this.segment(metadataId)}/provider-links`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getImageCandidates(metadataId: string, requestOptions?: RequestOptions): Promise<MetadataImageOption[]> {
		return this._get(`/metadata/${this.segment(metadataId)}/image-candidates`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	selectImage(metadataId: string, body: SelectMetadataImage, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._put(`/metadata/${this.segment(metadataId)}/images/${this.segment(body.type)}`, {
			body: { providerId: body.providerId, url: body.url },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Uploads an artwork file for one kind; never retried, like every other image upload. */
	uploadImage(metadataId: string, type: MetadataImageType, file: Blob, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		const body = new FormData();
		body.set("file", file, `${type}.upload`);

		return this._put(`/metadata/${this.segment(metadataId)}/images/${this.segment(type)}`, {
			body,
			skipRetry: true,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Queues a title refresh (`all`) or an artwork-only refresh (`images`); both answer the queued operation. */
	refresh(metadataId: string, body: MetadataRefreshBody, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post(`/metadata/${this.segment(metadataId)}/refresh`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshImages(metadataId: string, body?: { force?: boolean }, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post(`/metadata/${this.segment(metadataId)}/refresh-images`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes several titles in turn; a delete held back by active streams needs `force`. */
	bulkDelete(
		metadataIds: string[],
		options: { force?: boolean | undefined } = {},
		requestOptions?: RequestOptions,
	): Promise<BulkDeleteResult> {
		return this._post("/metadata/bulk-delete", {
			body: { ids: metadataIds, force: options.force },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Force-refreshes the artwork of several titles in turn; the outcome of each id comes back in `results`. */
	bulkRefreshImages(metadataIds: string[], requestOptions?: RequestOptions): Promise<BulkRefreshResult> {
		return this._post("/metadata/bulk-refresh-images", {
			body: { ids: metadataIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Merges one duplicate title into the target; `admin.mergeMetadata` merges several at once. */
	merge(metadataId: string, sourceMetadataId: string, requestOptions?: RequestOptions): Promise<MetadataMergeResult> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, {
			body: { sourceIds: [sourceMetadataId] },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	delete(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/metadata/${this.segment(metadataId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getSimilar<F extends string>(
		metadataId: string,
		query?: PaginationQuery & FieldsQuery<F> & MetadataImageTypesQuery & { include?: Array<"state"> | undefined },
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<DiscoverMetadata<F> & { state?: MetadataState }>> {
		return this._get(`/metadata/${this.segment(metadataId)}/similar`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
