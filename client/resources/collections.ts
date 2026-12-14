import type { SuccessResponse } from "@sdk/common/api";
import type {
	CollectionByIdQuery,
	CollectionByIdResponse,
	CollectionFilters,
	CollectionWithRelations,
	UpdateCollection,
} from "@sdk/common/collection.types";

import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery } from "@sdk/common/contract/pagination";
import type { SortQuery } from "@sdk/common/contract/sorting";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class CollectionsClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & CollectionFilters & SortQuery,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<CollectionWithRelations, F>>> {
		return this._get("/collections", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(
		collectionId: string,
		query?: CollectionByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<CollectionByIdResponse, F>> {
		return this._get(`/collections/${this.segment(collectionId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update<F extends string>(
		collectionId: string,
		body: UpdateCollection,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<CollectionWithRelations, F>> {
		return this._patch(`/collections/${this.segment(collectionId)}`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateOrder(collectionId: string, metadataIds: string[], requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._put(`/collections/${this.segment(collectionId)}/order`, {
			body: { metadataIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
