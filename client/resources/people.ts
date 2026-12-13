import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { RefreshScope } from "@sdk/common/catalog-refresh";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse } from "@sdk/common/contract/pagination";
import type { PersonByIdQuery, PersonByIdResponse, PersonListQuery, PersonWithRelations } from "@sdk/common/people.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class PeopleClient extends BaseResource {
	getAll<F extends string>(
		query?: PersonListQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<PaginatedResponse<SelectFields<PersonByIdResponse, F>>> {
		return this._get("/people", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(
		personId: string,
		query?: PersonByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<PersonByIdResponse, F>> {
		return this._get(`/people/${this.segment(personId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refresh<F extends string>(
		personId: string,
		scope: RefreshScope = "all",
		requestOptions?: RequestOptions,
	): Promise<SelectFields<PersonWithRelations, F>> {
		return this._post(`/people/${this.segment(personId)}/refresh`, {
			body: { scope },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	refreshImage<F extends string>(personId: string, requestOptions?: RequestOptions): Promise<SelectFields<PersonWithRelations, F>> {
		return this.refresh(personId, "images", requestOptions);
	}

	/** Refreshes several people in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(personIds: string[], requestOptions?: RequestOptions): Promise<BulkRefreshResult> {
		return this._post("/people/bulk-refresh", {
			body: { ids: personIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
