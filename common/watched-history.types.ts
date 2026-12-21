import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { CatalogMediaTypeSchema } from "./catalog-media-type";
import type { FieldsQuery } from "./contract/fields";
import { BooleanFilterSchema } from "./contract/filters";
import type { CursorPaginationQuery } from "./contract/pagination";
import { EpisodeSchema } from "./episode.types";
import { ImageSchema } from "./image.types";
import { MetadataSchema } from "./metadata.types";
import { t } from "./schema-t";
import { EntitySchema, WireTimestamp } from "./schema-utils";
import { SeasonSchema } from "./season.types";

export const WatchedHistorySchema = EntitySchema(
	t.Object({
		id: t.String(),
		mediaFileId: t.String(),
		profileId: t.String(),
		durationWatched: t.Nullable(t.Integer({ minimum: 0 })),
		isFullWatch: t.Boolean(),
		watchedAt: WireTimestamp,
	}),
	"WatchedHistory",
);

export const WatchedHistoryWithRelationsSchema = t.Composite(
	[
		WatchedHistorySchema,
		t.Object({
			metadata: MetadataSchema,
			episode: t.Nullable(EpisodeSchema),
			season: t.Nullable(SeasonSchema),
			backdrop: t.Nullable(ImageSchema),
		}),
	],
	{ $id: "WatchedHistoryWithRelations" },
);

export type WatchedHistoryWithRelations = typeof WatchedHistoryWithRelationsSchema.static;

/** The `include` values `GET /me/watched-history` accepts; every relation is off by default. */
export const WATCHED_HISTORY_INCLUDES = ["metadata", "episode", "season", "backdrop"] as const;

export type WatchedHistoryInclude = (typeof WATCHED_HISTORY_INCLUDES)[number];

/**
 * `GET /me/watched-history` row: the history core row always, and each
 * relation only when its `include` value was requested.
 */
export const WatchedHistoryListItemSchema = t.Composite(
	[
		WatchedHistorySchema,
		t.Object({
			metadata: t.Optional(MetadataSchema),
			episode: t.Optional(t.Nullable(EpisodeSchema)),
			season: t.Optional(t.Nullable(SeasonSchema)),
			backdrop: t.Optional(t.Nullable(ImageSchema)),
		}),
	],
	{ $id: "WatchedHistoryListItem" },
);

export type WatchedHistoryListItem = typeof WatchedHistoryListItemSchema.static;

export const CreateWatchedHistorySchema = t.Object(
	{
		mediaFileId: t.String(),
		profileId: t.Optional(t.String()),

		durationWatched: t.Optional(t.Number({ minimum: 0 })),
		isFullWatch: t.Optional(t.Boolean()),
	},
	{ $id: "CreateWatchedHistory" },
);

export type CreateWatchedHistory = typeof CreateWatchedHistorySchema.static;

/** Query keys accepted by the watched-history list route; `completed` means a full watch. */
export const WatchedHistoryFiltersSchema = t.Object(
	{
		q: t.Optional(t.String({ maxLength: 200 })),
		metadataId: t.Optional(t.String()),
		libraryId: t.Optional(t.String()),
		type: t.Optional(CatalogMediaTypeSchema),
		completed: t.Optional(BooleanFilterSchema),
		watchedAtFrom: t.Optional(WireTimestamp),
		watchedAtTo: t.Optional(WireTimestamp),
	},
	{ $id: "WatchedHistoryFilters" },
);

export type WatchedHistoryFilters = typeof WatchedHistoryFiltersSchema.static;

export const WatchedHistorySortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("watchedAt"), t.Literal("createdAt")])),
		}),
	],
	{ $id: "WatchedHistorySorting" },
);

export type WatchedHistorySorting = typeof WatchedHistorySortingSchema.static;

/** Query of `GET /me/watched-history`: cursor paging, `fields` projection, filters, sorting and the opt-in `include` relations. */
export type WatchedHistoryListQuery<F extends string = string> = CursorPaginationQuery &
	FieldsQuery<F> &
	WatchedHistoryFilters &
	WatchedHistorySorting & { include?: WatchedHistoryInclude[] | undefined };
