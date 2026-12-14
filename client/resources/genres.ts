import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { CursorPaginationQuery } from "@sdk/common/contract/pagination";
import type { Genre, GenreFilters, GenreSorting } from "@sdk/common/genre.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class GenresClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & GenreFilters & GenreSorting,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<Genre, F>>> {
		return this._get("/genres", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(genreId: string, query?: FieldsQuery<F>, requestOptions?: RequestOptions): Promise<SelectFields<Genre, F>> {
		return this._get(`/genres/${this.segment(genreId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
