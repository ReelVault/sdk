import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const GenreSchema = EntitySchema(t.Object({ id: t.String(), stableKey: t.String(), name: t.String() }), "Genre");

export type Genre = typeof GenreSchema.static;

export const CreateGenreSchema = t.Object(
	{
		name: t.String({ minLength: 1 }),
	},
	{ $id: "CreateGenre" },
);

export type CreateGenre = typeof CreateGenreSchema.static;

export const UpdateGenreSchema = t.Partial(CreateGenreSchema, { $id: "UpdateGenre" });

export type UpdateGenre = typeof UpdateGenreSchema.static;

export const GenreFiltersSchema = t.Object(
	{
		name: t.Optional(t.String()),
	},
	{ $id: "GenreFilters" },
);

export type GenreFilters = typeof GenreFiltersSchema.static;

export const GenreSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("name"), t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "GenreSorting" },
);

export type GenreSorting = typeof GenreSortingSchema.static;
