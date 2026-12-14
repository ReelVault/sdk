import { CatalogMediaTypeSchema } from "./catalog-media-type";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/** Keys accepted by the server-side sort of `GET /me/continue-watching`. `pinned` lists pinned titles first. */
export const ContinueWatchingSortBySchema = t.Union(
	[t.Literal("lastWatched"), t.Literal("title"), t.Literal("addedAt"), t.Literal("pinned")],
	{
		$id: "ContinueWatchingSortBy",
	},
);

export type ContinueWatchingSortBy = typeof ContinueWatchingSortBySchema.static;

export const ContinueWatchingSortOrderSchema = t.Union([t.Literal("asc"), t.Literal("desc")], { $id: "ContinueWatchingSortOrder" });

export type ContinueWatchingSortOrder = typeof ContinueWatchingSortOrderSchema.static;

/** Sorting parameters of the continue-watching row. */
export const ContinueWatchingSortingSchema = t.Object(
	{
		sortBy: t.Optional(ContinueWatchingSortBySchema),
		sortOrder: t.Optional(ContinueWatchingSortOrderSchema),
	},
	{ $id: "ContinueWatchingSorting" },
);

export type ContinueWatchingSorting = typeof ContinueWatchingSortingSchema.static;

/** `GET /me/continue-watching`: sorting, page size and the paused-title flag. */
export const ContinueWatchingQuerySchema = t.Composite(
	[
		ContinueWatchingSortingSchema,
		t.Object({
			limit: t.Optional(t.IntegerString({ minimum: 1, maximum: 50 })),
			includeDismissed: t.Optional(t.Boolean()),
		}),
	],
	{ $id: "ContinueWatchingQuery" },
);

export type ContinueWatchingQuery = typeof ContinueWatchingQuerySchema.static;
export const ContinueWatchingItemMetadataSchema = t.Object(
	{
		id: t.String(),
		title: t.String(),
		type: CatalogMediaTypeSchema,
	},
	{ $id: "ContinueWatchingItemMetadata" },
);

export type ContinueWatchingItemMetadata = typeof ContinueWatchingItemMetadataSchema.static;

export const ContinueWatchingItemEpisodeSchema = t.Object(
	{
		title: t.Nullable(t.String()),
		episodeNumber: t.Integer(),
		seasonNumber: t.Integer(),
		absoluteNumber: t.Nullable(t.Integer()),
	},
	{ $id: "ContinueWatchingItemEpisode" },
);

export type ContinueWatchingItemEpisode = typeof ContinueWatchingItemEpisodeSchema.static;

export const ContinueWatchingItemSchema = t.Object(
	{
		mediaFileId: t.String(),
		metadata: ContinueWatchingItemMetadataSchema,
		backdropId: t.Nullable(t.String()),
		/** Version of the backdrop image — feeds the client's image cache key. */
		backdropUpdatedAt: t.Nullable(WireTimestamp),
		episode: t.Nullable(ContinueWatchingItemEpisodeSchema),
		position: t.Number({ minimum: 0 }),
		duration: t.Number({ minimum: 0 }),
		progressPercent: t.Number({ minimum: 0, maximum: 100 }),
		/** Whether the title is pinned to the top of Continue Watching. */
		pinned: t.Boolean(),
		audioStreamIndex: t.Optional(t.Nullable(t.Integer({ minimum: 0 }))),
		subtitleId: t.Optional(t.Nullable(t.String())),
		/** Set when the title is paused; present only for responses that include dismissed titles. */
		dismissedAt: t.Optional(t.Nullable(t.String())),
	},
	{ $id: "ContinueWatchingItem" },
);

export type ContinueWatchingItem = typeof ContinueWatchingItemSchema.static;

export const ContinueWatchingResponseSchema = t.Object(
	{
		data: t.Array(ContinueWatchingItemSchema),
	},
	{ $id: "ContinueWatchingResponse" },
);

export type ContinueWatchingResponse = typeof ContinueWatchingResponseSchema.static;

/**
 * `PATCH /me/continue-watching/{metadataId}` body: at least one field must be
 * present — `dismissed: true` hides the title, `dismissed: false` restores it,
 * `pinned` sets or clears its pin. An empty body changes nothing and refuses.
 */
export const UpdateContinueWatchingStateSchema = t.Union(
	[
		t.Object({ dismissed: t.Boolean(), pinned: t.Optional(t.Boolean()) }),
		t.Object({ pinned: t.Boolean(), dismissed: t.Optional(t.Boolean()) }),
	],
	{ $id: "UpdateContinueWatchingState" },
);

export type UpdateContinueWatchingState = typeof UpdateContinueWatchingStateSchema.static;
