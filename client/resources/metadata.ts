import type { MetadataMergeResult } from "@sdk/common/admin-merge-split";
import type { SuccessResponse } from "@sdk/common/api";
import type { BulkDeleteResult } from "@sdk/common/bulk-delete";
import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { FacetName, FacetQuery, IncludeQuery } from "@sdk/common/contract/filters";
import type { FacetResults } from "@sdk/common/contract/page";
import type { CursorPaginationQuery, PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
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
	MetadataWithRelation,
	UpdateMetadata,
} from "@sdk/common/metadata.types";
import type { MetadataImageOption, MetadataImageType, SelectMetadataImage } from "@sdk/common/metadata-images";
import type { MetadataState } from "@sdk/common/metadata-state";
import type { OperationQueuedResponse } from "@sdk/common/workers";
import { BaseResource } from "../core/base-resource";

export type UpNextEntry = UpNextResponse["data"][number];

export class MetadataClient extends BaseResource {
	/** The core row by default; each `include` value adds only its own fragment (`state`, `actions`, `images` or `genres`). */
	getAll<F extends string>(
		query?: CursorPaginationQuery &
			FieldsQuery<F> &
			MetadataFilters &
			MetadataSorting &
			MetadataGrouping &
			MetadataImageTypesQuery &
			FacetQuery & { include?: MetadataListInclude[] | undefined },
	): Promise<PaginatedResponse<SelectFields<MetadataListItem, F>>> {
		return this._get("/metadata", { query });
	}

	/** Facet counts for the supplied filters; each facet ignores its own filter. */
	getFacets<F extends FacetName>(query: MetadataFilters & FacetQuery<F>): Promise<FacetResults>;
	/** Unknown names are dropped by the server, so older callers can still send dynamic facets. */
	getFacets(query: MetadataFilters & FacetQuery): Promise<FacetResults>;
	getFacets(query: MetadataFilters & FacetQuery): Promise<FacetResults> {
		return this._get("/metadata/facets", { query });
	}

	/** The core row always; each `include` value adds only its own fragment. */
	getById<F extends string>(metadataId: string, query?: MetadataByIdQuery<F>): Promise<SelectFields<MetadataByIdResponse, F>> {
		return this._get(`/metadata/${this.segment(metadataId)}`, { query });
	}

	/** Creates a title (admin only); the route answers 201 with the created title and its relations. */
	create<F extends string>(body: CreateMetadata, query?: FieldsQuery<F>): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._post("/metadata", { body, query });
	}

	update<F extends string>(
		metadataId: string,
		body: UpdateMetadata,
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._patch(`/metadata/${this.segment(metadataId)}`, { body, query });
	}

	rematch<F extends string>(
		metadataId: string,
		body: { providerId: string; externalId: string; overwriteLocked?: boolean | undefined },
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._post(`/metadata/${this.segment(metadataId)}/rematch`, { body, query });
	}

	/** Links an additional provider and re-aggregates without replacing the primary provider. */
	linkProvider<F extends string>(
		metadataId: string,
		body: { providerId: string; externalId: string },
		query?: FieldsQuery<F>,
	): Promise<SelectFields<MetadataWithRelation, F>> {
		return this._post(`/metadata/${this.segment(metadataId)}/provider-links`, { body, query });
	}

	getImageCandidates(metadataId: string): Promise<MetadataImageOption[]> {
		return this._get(`/metadata/${this.segment(metadataId)}/image-candidates`);
	}

	selectImage(metadataId: string, body: SelectMetadataImage): Promise<SuccessResponse> {
		return this._put(`/metadata/${this.segment(metadataId)}/images/${this.segment(body.type)}`, {
			body: { providerId: body.providerId, url: body.url },
		});
	}

	uploadImage(metadataId: string, type: MetadataImageType, file: Blob): Promise<SuccessResponse> {
		const body = new FormData();
		body.set("file", file, `${type}.upload`);

		return this._put(`/metadata/${this.segment(metadataId)}/images/${this.segment(type)}`, { body });
	}

	/** Queues a title refresh (`all`) or an artwork-only refresh (`images`); both answer the queued operation. */
	refresh(metadataId: string, body: MetadataRefreshBody): Promise<OperationQueuedResponse> {
		return this._post(`/metadata/${this.segment(metadataId)}/refresh`, { body });
	}

	refreshImages(metadataId: string, body?: { force?: boolean }): Promise<SuccessResponse> {
		return this._post(`/metadata/${this.segment(metadataId)}/refresh-images`, { body });
	}

	/** Removes several titles in turn; a delete held back by active streams needs `force`. */
	bulkDelete(metadataIds: string[], options: { force?: boolean | undefined } = {}): Promise<BulkDeleteResult> {
		return this._post("/metadata/bulk-delete", { body: { ids: metadataIds, force: options.force } });
	}

	/** Force-refreshes the artwork of several titles in turn; the outcome of each id comes back in `results`. */
	bulkRefreshImages(metadataIds: string[]): Promise<BulkRefreshResult> {
		return this._post("/metadata/bulk-refresh-images", { body: { ids: metadataIds } });
	}

	/** Merges one duplicate title into the target; `admin.mergeMetadata` merges several at once. */
	merge(metadataId: string, sourceMetadataId: string): Promise<MetadataMergeResult> {
		return this._post(`/metadata/${this.segment(metadataId)}/merge`, { body: { sourceIds: [sourceMetadataId] } });
	}

	delete(metadataId: string): Promise<void> {
		return this._delete<void>(`/metadata/${this.segment(metadataId)}`);
	}

	getSimilar<F extends string>(
		metadataId: string,
		query?: PaginationQuery & FieldsQuery<F> & IncludeQuery,
	): Promise<PaginatedResponse<SelectFields<MetadataWithRelation, F> & { state?: MetadataState }>> {
		return this._get(`/metadata/${this.segment(metadataId)}/similar`, { query });
	}
}
