import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { MediaFileSchema } from "./media-file.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const MovieSchema = EntitySchema(t.Object({ id: t.String(), stableKey: t.String(), metadataId: t.String() }), "Movie");

export type Movie = typeof MovieSchema.static;

export const MovieWithRelationsSchema = t.Composite(
	[
		MovieSchema,
		t.Object({
			mediaFiles: t.Array(MediaFileSchema),
		}),
	],
	{ $id: "MovieWithRelations" },
);

export type MovieWithRelations = typeof MovieWithRelationsSchema.static;

export const MovieFiltersSchema = t.Object(
	{
		metadataId: t.Optional(t.String()),
	},
	{ $id: "MovieFilters" },
);

export type MovieFilters = typeof MovieFiltersSchema.static;

export const MovieSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "MovieSorting" },
);

export type MovieSorting = typeof MovieSortingSchema.static;
