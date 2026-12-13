import { SortQuerySchema } from "@sdk/common/contract/sorting";
import type { FieldsQuery } from "./contract/fields";
import { EpisodeWithRelationsSchema } from "./episode.types";
import { ImageSchema } from "./image.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const SeasonSchema = EntitySchema(
	t.Object({
		id: t.String(),
		stableKey: t.String(),
		metadataId: t.String(),
		imageId: t.Nullable(t.String()),
		seasonNumber: t.Integer(),
		name: t.Nullable(t.String()),
		overview: t.Nullable(t.String()),
		airDate: t.Nullable(t.String()),
		status: t.Nullable(t.String()),
	}),
	"Season",
);

export type Season = typeof SeasonSchema.static;

/** The `include` values `GET /seasons/:id` accepts; every fragment is off by default. */
export type SeasonInclude = "episodes" | "images";

/** Query of `GET /seasons/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type SeasonByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: SeasonInclude[] | undefined };

/**
 * `GET /seasons/:id` response: the frozen core row always, and each `include`
 * fragment — the season's episodes (one page of 20 with `hasMore`, exactly as
 * the episodes route returns them) or its images — only when requested.
 */
export const SeasonByIdResponseSchema = t.Composite(
	[
		SeasonSchema,
		t.Object({
			episodes: t.Optional(
				t.Object({
					data: t.Array(EpisodeWithRelationsSchema),
					hasMore: t.Boolean(),
				}),
			),
			images: t.Optional(
				t.Array(
					t.Object({
						imageType: t.String(),
						data: t.Nullable(ImageSchema),
					}),
				),
			),
		}),
	],
	{ $id: "SeasonByIdResponse" },
);

export type SeasonByIdResponse = typeof SeasonByIdResponseSchema.static;

export const SeasonFiltersSchema = t.Object(
	{
		metadataId: t.Optional(t.String()),
		name: t.Optional(t.String()),
		seasonNumber: t.Optional(t.Number()),
		airDate: t.Optional(t.String()),
		status: t.Optional(t.String()),
	},
	{ $id: "SeasonFilters" },
);

export type SeasonFilters = typeof SeasonFiltersSchema.static;

export const SeasonSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(
				t.Union([
					t.Literal("name"),
					t.Literal("seasonNumber"),
					t.Literal("airDate"),
					t.Literal("status"),
					t.Literal("createdAt"),
					t.Literal("updatedAt"),
				]),
			),
		}),
	],
	{ $id: "SeasonSorting" },
);

export type SeasonSorting = typeof SeasonSortingSchema.static;
