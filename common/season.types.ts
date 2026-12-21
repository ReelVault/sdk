import { SortQuerySchema } from "@sdk/common/contract/sorting";

import type { FieldsQuery } from "./contract/fields";
import { RelationPageSchema } from "./contract/page";
import type { CursorPaginationQuery } from "./contract/pagination";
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

/**
 * The active profile's watch progress in one season: the completed episodes of
 * the season's total, returned as `progress` only when `include=progress` was
 * requested. `percent` is null when the season has no episodes.
 */
export const SeasonProgressSchema = t.Object(
	{
		watchedCount: t.Integer({ minimum: 0 }),
		totalCount: t.Integer({ minimum: 0 }),
		percent: t.Nullable(t.Number({ minimum: 0, maximum: 100 })),
	},
	{ $id: "SeasonProgress" },
);

export type SeasonProgress = typeof SeasonProgressSchema.static;

/** The `include` values `GET /seasons/:id` accepts; every fragment is off by default. */
export const SEASON_INCLUDES = ["episodes", "images", "progress"] as const;

export type SeasonInclude = (typeof SEASON_INCLUDES)[number];

/** The `include` values `GET /seasons` accepts; every fragment is off by default. */
export const SEASON_LIST_INCLUDES = ["progress"] as const;

export type SeasonListInclude = (typeof SEASON_LIST_INCLUDES)[number];

/** Query of `GET /seasons/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type SeasonByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: SeasonInclude[] | undefined };

/**
 * `GET /seasons/:id` response: the frozen core row always, and each `include`
 * fragment — the season's episodes (one page of 20 with `hasMore`, exactly as
 * the episodes route returns them), its images or its watch progress — only
 * when requested.
 */
export const SeasonByIdResponseSchema = t.Composite(
	[
		SeasonSchema,
		t.Object({
			episodes: t.Optional(RelationPageSchema(EpisodeWithRelationsSchema)),
			images: t.Optional(
				t.Array(
					t.Object({
						imageType: t.String(),
						data: t.Nullable(ImageSchema),
					}),
				),
			),
			progress: t.Optional(SeasonProgressSchema),
		}),
	],
	{ $id: "SeasonByIdResponse" },
);

export type SeasonByIdResponse = typeof SeasonByIdResponseSchema.static;

/**
 * `GET /seasons` row: the frozen core row always, and the active profile's
 * watch progress (`progress`) only when `include=progress` was requested.
 */
export const SeasonListItemSchema = t.Composite(
	[
		SeasonSchema,
		t.Object({
			progress: t.Optional(SeasonProgressSchema),
		}),
	],
	{ $id: "SeasonListItem" },
);

export type SeasonListItem = typeof SeasonListItemSchema.static;

/** Query of `GET /seasons`: cursor-capable paging, `fields` projection, filters, sorting and the opt-in `include` fragments. */
export type SeasonListQuery<F extends string = string> = CursorPaginationQuery &
	FieldsQuery<F> &
	SeasonFilters &
	SeasonSorting & { include?: SeasonListInclude[] | undefined };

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
