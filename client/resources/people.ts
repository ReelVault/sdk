import type { RefreshScope } from "@sdk/common/catalog-refresh";
import type { BulkResult } from "@sdk/common/contract/bulk";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { PersonByIdQuery, PersonByIdResponse, PersonListQuery, PersonWithRelations } from "@sdk/common/people.types";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class PeopleClient extends BaseResource {
	list<F extends string>(query?: PersonListQuery<F>, requestOptions?: RequestOptions): Promise<Page<SelectFields<PersonByIdResponse, F>>> {
		return this._get("/people", {
			query,
			requestOptions,
		});
	}

	get<F extends string>(
		personId: string,
		query?: PersonByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<PersonByIdResponse, F>> {
		return this._get(`/people/${this.segment(personId)}`, {
			query,
			requestOptions,
		});
	}

	refresh(personId: string, scope: RefreshScope = "all", requestOptions?: RequestOptions): Promise<PersonWithRelations> {
		return this._post(`/people/${this.segment(personId)}/refresh`, {
			body: { scope },
			requestOptions,
		});
	}

	refreshImage(personId: string, requestOptions?: RequestOptions): Promise<PersonWithRelations> {
		return this.refresh(personId, "images", requestOptions);
	}

	/** Refreshes several people in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(personIds: string[], requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/people/bulk-refresh", {
			body: { ids: personIds },
			requestOptions,
		});
	}
}
