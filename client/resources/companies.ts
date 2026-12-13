import type { Company, CompanyFilters, CompanySorting } from "@sdk/common/companies.types";
import type { MetadataWithNewContent } from "@sdk/common/discover.types";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/contract/pagination";
import { BaseResource } from "../core/base-resource";

export class CompaniesClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & CompanyFilters & CompanySorting,
	): Promise<PaginatedResponse<SelectFields<Company, F>>> {
		return this._get("/companies", { query });
	}

	getById<F extends string>(companyId: string, query?: FieldsQuery<F>): Promise<SelectFields<Company, F>> {
		return this._get(`/companies/${this.segment(companyId)}`, { query });
	}

	getMetadata(companyId: string, query?: { limit?: number }): Promise<MetadataWithNewContent[]> {
		return this._get(`/companies/${this.segment(companyId)}/metadata`, { query });
	}
}
