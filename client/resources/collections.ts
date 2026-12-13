import type { SuccessResponse } from "@sdk/common/api";
import type {
	CollectionByIdQuery,
	CollectionByIdResponse,
	CollectionFilters,
	CollectionWithRelations,
	UpdateCollection,
} from "@sdk/common/collection.types";

import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/contract/pagination";
import type { SortQuery } from "@sdk/common/contract/sorting";
import { BaseResource } from "../core/base-resource";

export class CollectionsClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & CollectionFilters & SortQuery,
	): Promise<PaginatedResponse<SelectFields<CollectionWithRelations, F>>> {
		return this._get("/collections", { query });
	}

	getById<F extends string>(collectionId: string, query?: CollectionByIdQuery<F>): Promise<SelectFields<CollectionByIdResponse, F>> {
		return this._get(`/collections/${this.segment(collectionId)}`, { query });
	}

	update<F extends string>(
		collectionId: string,
		body: UpdateCollection,
		query?: FieldsQuery<F>,
	): Promise<SelectFields<CollectionWithRelations, F>> {
		return this._patch(`/admin/collections/${this.segment(collectionId)}`, { body, query });
	}

	updateOrder(collectionId: string, metadataIds: string[]): Promise<SuccessResponse> {
		return this._put(`/admin/collections/${this.segment(collectionId)}/order`, { body: { metadataIds } });
	}
}
