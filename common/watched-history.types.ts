import { SortQuerySchema } from "@sdk/common/sorting";
import { CatalogMediaTypeSchema } from "./catalog-media-type";
import { BooleanFilterSchema } from "./contract/filters";
import { EpisodeSchema } from "./episode.types";
import { ImageSchema } from "./image.types";
import { MetadataSchema } from "./metadata.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";
import { SeasonSchema } from "./season.types";

export const WatchedHistorySchema = EntitySchema(
	t.Object({
		id: t.String(),
		mediaFileId: t.String(),
		profileId: t.String(),
		durationWatched: t.Nullable(t.Integer({ minimum: 0 })),
		isFullWatch: t.Boolean(),
		watchedAt: t.Date(),
	}),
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
		watchedAtFrom: t.Optional(t.String({ format: "date-time" })),
		watchedAtTo: t.Optional(t.String({ format: "date-time" })),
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
