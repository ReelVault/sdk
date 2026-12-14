import type { Company, CompanyFilters, CompanySorting } from "@sdk/common/companies.types";
import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery } from "@sdk/common/contract/pagination";
import type { MetadataWithNewContent } from "@sdk/common/discover.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class CompaniesClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & CompanyFilters & CompanySorting,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<Company, F>>> {
		return this._get("/companies", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(companyId: string, query?: FieldsQuery<F>, requestOptions?: RequestOptions): Promise<SelectFields<Company, F>> {
		return this._get(`/companies/${this.segment(companyId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getMetadata(companyId: string, query?: { limit?: number }, requestOptions?: RequestOptions): Promise<MetadataWithNewContent[]> {
		return this._get(`/companies/${this.segment(companyId)}/metadata`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
