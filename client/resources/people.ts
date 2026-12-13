import type { BulkRefreshResult } from "@sdk/common/bulk-refresh";
import type { FieldsQuery, SelectFields } from "@sdk/common/fields";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/pagination";
import type { PersonByIdQuery, PersonByIdResponse, PersonFilters, PersonSorting, PersonWithRelations } from "@sdk/common/people.types";
import { BaseResource } from "../core/base-resource";

export class PeopleClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & PersonFilters & PersonSorting,
	): Promise<PaginatedResponse<SelectFields<PersonWithRelations, F>>> {
		return this._get("/people", { query });
	}

	getById<F extends string>(personId: string, query?: PersonByIdQuery<F>): Promise<SelectFields<PersonByIdResponse, F>> {
		return this._get(`/people/${this.segment(personId)}`, { query });
	}

	refresh<F extends string>(personId: string): Promise<SelectFields<PersonWithRelations, F>> {
		return this._post(`/people/${this.segment(personId)}/refresh`);
	}

	refreshImage<F extends string>(personId: string): Promise<SelectFields<PersonWithRelations, F>> {
		return this._post(`/people/${this.segment(personId)}/refresh-image`);
	}

	/** Refreshes several people in turn; the outcome of each id comes back in `results`. */
	bulkRefresh(personIds: string[]): Promise<BulkRefreshResult> {
		return this._post("/people/bulk-refresh", { body: { ids: personIds } });
	}
}
