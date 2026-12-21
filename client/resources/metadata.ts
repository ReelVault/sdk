import type { MetadataMergeResult } from "@sdk/common/admin-merge-split";
import type { SuccessResponse } from "@sdk/common/api";
import type { BulkResult } from "@sdk/common/contract/bulk";
import type { FieldsQuery } from "@sdk/common/contract/fields";
import type { FacetName, FacetQuery } from "@sdk/common/contract/filters";
import type { FacetResults, Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery, PaginationQuery } from "@sdk/common/contract/pagination";
import type { DiscoverMetadata } from "@sdk/common/discover.types";
import type { UpNextResponse } from "@sdk/common/episode-navigation";
import type { MetadataImageOption, MetadataImageType, SelectMetadataImage } from "@sdk/common/metadata-images";
import type { MetadataState } from "@sdk/common/metadata-state";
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
	MetadataSimilarInclude,
	MetadataSorting,
	UpdateMetadata,
} from "@sdk/common/metadata.types";
import type { OperationQueuedResponse } from "@sdk/common/workers";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export type UpNextEntry = UpNextResponse["data"][number];

export class MetadataClient extends BaseResource {
	/** The core row by default, projected by `fields`; each `include` value adds only its own fragment (`state`, `actions`, `images`, `genres` or `rating`). Facet counts are `getFacets`. */
	list<F extends string>(
		query?: CursorPaginationQuery &
			FieldsQuery<F> &
			MetadataFilters &
			MetadataSorting &
			MetadataGrouping &
			MetadataImageTypesQuery & { include?: MetadataListInclude[] | undefined },
		requestOptions?: RequestOptions,
	): Promise<Page<MetadataListItem<F>>> {
		return this._get("/metadata", {
			query,
			requestOptions,
		});
	}

	/** Facet counts for the supplied filters; each facet ignores its own filter. */
	getFacets<F extends FacetName = FacetName>(
		query: MetadataFilters & FacetQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<FacetResults> {
		return this._get("/metadata/facets", {
			query,
			requestOptions,
		});
	}

	/** The core row always, projected by `fields`; each `include` fragment and the new-content call-outs ride in full. */
	get<F extends string>(
		metadataId: string,
		query?: MetadataByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<MetadataByIdResponse<F>> {
		return this._get(`/metadata/${this.segment(metadataId)}`, {
			query,
			requestOptions,
		});
	}

	/** Creates a title (admin only); the route answers 201 with the created title and its relations. */
	create<F extends string>(body: CreateMetadata, query?: FieldsQuery<F>, requestOptions?: RequestOptions): Promise<DiscoverMetadata<F>> {
		return this._post("/metadata", {
			body,
			query,
			requestOptions,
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
			requestOptions,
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
			requestOptions,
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
			requestOptions,
		});
	}

	listImageCandidates(metadataId: string, requestOptions?: RequestOptions): Promise<MetadataImageOption[]> {
		return this._get(`/metadata/${this.segment(metadataId)}/image-candidates`, {
			requestOptions,
		});
	}

	selectImage(metadataId: string, body: SelectMetadataImage, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._put(`/metadata/${this.segment(metadataId)}/images/${this.segment(body.type)}`, {
			body: { providerId: body.providerId, url: body.url },
			requestOptions,
		});
	}

	/** Uploads an artwork file for one kind; never retried, like every other image upload. */
	uploadImage(metadataId: string, type: MetadataImageType, file: Blob, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		const body = new FormData();
		body.set("file", file, `${type}.upload`);

		return this._put(`/metadata/${this.segment(metadataId)}/images/${this.segment(type)}`, {
			body,
			skipRetry: true,
			requestOptions,
		});
	}

	/** Queues a title refresh (`all`) or an artwork-only refresh (`images`); both answer the queued operation. */
	refresh(metadataId: string, body: MetadataRefreshBody, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post(`/metadata/${this.segment(metadataId)}/refresh`, {
			body,
			requestOptions,
		});
	}

	/** Removes several titles in turn; a delete held back by active streams needs `force`. */
	bulkDelete(metadataIds: string[], options: { force?: boolean | undefined } = {}, requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/metadata/bulk-delete", {
			body: { ids: metadataIds, force: options.force },
			requestOptions,
		});
	}

	/** Merges one duplicate title into the target; `admin.mergeMetadata` merges several at once. */
	merge(metadataId: string, sourceMetadataId: string, requestOptions?: RequestOptions): Promise<MetadataMergeResult> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, {
			body: { sourceIds: [sourceMetadataId] },
			requestOptions,
		});
	}

	delete(metadataId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/metadata/${this.segment(metadataId)}`, {
			requestOptions,
		});
	}

	listSimilar<F extends string>(
		metadataId: string,
		query?: PaginationQuery & FieldsQuery<F> & MetadataImageTypesQuery & { include?: MetadataSimilarInclude[] | undefined },
		requestOptions?: RequestOptions,
	): Promise<Page<DiscoverMetadata<F> & { state?: MetadataState }>> {
		return this._get(`/metadata/${this.segment(metadataId)}/similar`, {
			query,
			requestOptions,
		});
	}
}
