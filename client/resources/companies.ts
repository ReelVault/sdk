import { clampCompanyMetadataLimit, type CompanyMetadataQuery } from "@sdk/common/companies.constants";
import type { Company, CompanyFilters, CompanySorting } from "@sdk/common/companies.types";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery } from "@sdk/common/contract/pagination";
import type { MetadataWithNewContent } from "@sdk/common/discover.types";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class CompaniesClient extends BaseResource {
	list<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & CompanyFilters & CompanySorting,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<Company, F>>> {
		return this._get("/companies", {
			query,
			requestOptions,
		});
	}

	get<F extends string>(companyId: string, query?: FieldsQuery<F>, requestOptions?: RequestOptions): Promise<SelectFields<Company, F>> {
		return this._get(`/companies/${this.segment(companyId)}`, {
			query,
			requestOptions,
		});
	}

	/**
	 * List catalog titles associated with a production company.
	 *
	 * `query.limit` defaults server-side to `COMPANY_METADATA_DEFAULT_LIMIT` (100) and is
	 * clamped to `1..COMPANY_METADATA_MAX_LIMIT`; a fractional value is rejected by the server.
	 */
	listMetadata(companyId: string, query?: CompanyMetadataQuery, requestOptions?: RequestOptions): Promise<MetadataWithNewContent[]> {
		const limit = query?.limit === undefined ? undefined : clampCompanyMetadataLimit(query.limit);

		return this._get(`/companies/${this.segment(companyId)}/metadata`, {
			query: limit === undefined ? query : { ...query, limit },
			requestOptions,
		});
	}
}
