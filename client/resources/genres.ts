import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Genre, GenreFilters, GenreSorting } from "@sdk/common/genre.types";
import type { CursorPaginationQuery, PaginatedResponse } from "@sdk/common/contract/pagination";
import { BaseResource } from "../core/base-resource";

export class GenresClient extends BaseResource {
	getAll<F extends string>(
		query?: CursorPaginationQuery & FieldsQuery<F> & GenreFilters & GenreSorting,
	): Promise<PaginatedResponse<SelectFields<Genre, F>>> {
		return this._get("/genres", { query });
	}

	getById<F extends string>(genreId: string, query?: FieldsQuery<F>): Promise<SelectFields<Genre, F>> {
		return this._get(`/genres/${this.segment(genreId)}`, { query });
	}
}
