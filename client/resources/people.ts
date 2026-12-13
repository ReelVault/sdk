import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { RefreshScope } from "@sdk/common/catalog-refresh";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse } from "@sdk/common/contract/pagination";
import type { PersonByIdQuery, PersonByIdResponse, PersonListQuery, PersonWithRelations } from "@sdk/common/people.types";
import { BaseResource } from "../core/base-resource";

export class PeopleClient extends BaseResource {
	getAll<F extends string>(query?: PersonListQuery<F>): Promise<PaginatedResponse<SelectFields<PersonByIdResponse, F>>> {
		return this._get("/people", { query });
	}

	getById<F extends string>(personId: string, query?: PersonByIdQuery<F>): Promise<SelectFields<PersonByIdResponse, F>> {
		return this._get(`/people/${this.segment(personId)}`, { query });
	}

	refresh<F extends string>(personId: string, scope: RefreshScope = "all"): Promise<SelectFields<PersonWithRelations, F>> {
		return this._post(`/people/${this.segment(personId)}/refresh`, { body: { scope } });
	}

	refreshImage<F extends string>(personId: string): Promise<SelectFields<PersonWithRelations, F>> {
		return this.refresh(personId, "images");
	}

	/** Refreshes several people in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(personIds: string[]): Promise<BulkRefreshResult> {
		return this._post("/people/bulk-refresh", { body: { ids: personIds } });
	}
}
