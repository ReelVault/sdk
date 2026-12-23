import type { TSchema } from "@sinclair/typebox";

import { CatalogMediaTypeSchema } from "./catalog-media-type";
import { BooleanFilterSchema, FieldsQuerySchema, IncludeQuerySchema } from "./contract/filters";
import { type FacetResults, type Page, PageResponseSchema } from "./contract/page";
import { PaginationQuerySchema } from "./contract/pagination";
import { MetadataStateSchema } from "./metadata-state";
import { MetadataWithRelationSchema } from "./metadata.types";
import { PLAYLIST_REORDER_MAX_ITEMS } from "./playlists.constants";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export { MAX_PLAYLIST_ITEMS, MAX_PLAYLISTS_PER_PROFILE, PLAYLIST_REORDER_MAX_ITEMS } from "./playlists.constants";

/**
 * `watchlist` is the profile's one system default list: always present, never deletable, and with no
 * stored name — clients render its localized label from this code. `custom` lists carry their own name.
 */
export const PlaylistKindSchema = t.Union([t.Literal("watchlist"), t.Literal("custom")], { $id: "PlaylistKind" });

export type PlaylistKind = typeof PlaylistKindSchema.static;

export const PlaylistSchema = t.Object(
	{
		id: t.String(),
		/** Null on the system default list (`kind: "watchlist"`); a custom list's name is 1 to 200 characters. */
		name: t.Nullable(t.String({ minLength: 1, maxLength: 200 })),
		kind: PlaylistKindSchema,
		description: t.Nullable(t.String({ maxLength: 1000 })),
		/** Items the playlist holds, including the ones hidden from the profile. The default list has no item cap. */
		itemCount: t.Integer({ minimum: 0 }),
		/** Removes a title from this list once the profile has watched it. */
		autoRemoveWatched: t.Boolean(),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Playlist" },
);

export type Playlist = typeof PlaylistSchema.static;

/** `unavailable` marks a title with no playable file left. The item stays in the playlist and is not dropped. */
export const PlaylistItemStatusSchema = t.Union([t.Literal("playable"), t.Literal("unavailable")], { $id: "PlaylistItemStatus" });

export type PlaylistItemStatus = typeof PlaylistItemStatusSchema.static;

/**
 * The title card on a playlist item: the full relation row plus the profile's
 * watch state when `include=state` rides along. Unprojected — `fields`
 * narrows the card in the query contract (typed clients see it through
 * `SelectFields`), so the card's core properties stay required here.
 */
export const PlaylistMetadataCardSchema = t.Composite([MetadataWithRelationSchema, t.Object({ state: t.Optional(MetadataStateSchema) })], {
	$id: "PlaylistMetadataCard",
});

export type PlaylistMetadataCard = typeof PlaylistMetadataCardSchema.static;

export const PlaylistItemSchema = t.Object(
	{
		id: t.String(),
		/** The movie or episode the item refers to. Playback picks the playable file at play time. */
		metadataId: t.String({ minLength: 1 }),
		position: t.Integer({ minimum: 0 }),
		status: PlaylistItemStatusSchema,
		addedAt: WireTimestamp,
		/** The title's card, present when the list was asked for `include=metadata`; `fields` projects it. */
		metadata: t.Optional(PlaylistMetadataCardSchema),
	},
	{ $id: "PlaylistItem" },
);

export type PlaylistItem = typeof PlaylistItemSchema.static;

export const PlaylistPageSchema = PageResponseSchema(PlaylistSchema);

export type PlaylistPage = typeof PlaylistPageSchema.static;

/** The movie and show totals of a playlist's filtered items. */
export const PlaylistCountsSchema = t.Object(
	{ movie: t.Integer({ minimum: 0 }), tv_show: t.Integer({ minimum: 0 }) },
	{ $id: "PlaylistCounts" },
);

export type PlaylistCounts = typeof PlaylistCountsSchema.static;

export type PlaylistItemsResponse = Page<PlaylistItem, FacetResults> & {
	hiddenCount: number;
	counts: PlaylistCounts;
};

/** `t.Composite` cannot derive the page static type from `PageResponseSchema`'s asserted schema; reclaim it here. */
function assertPlaylistItemsResponseSchema(_schema: TSchema): asserts _schema is TSchema & { static: PlaylistItemsResponse } {
	// Type-level narrowing of the runtime-composed page schema.
}

const playlistItemsResponseSchema = t.Composite(
	[PageResponseSchema(PlaylistItemSchema), t.Object({ hiddenCount: t.Integer({ minimum: 0 }), counts: PlaylistCountsSchema })],
	{ $id: "PlaylistItemsResponse" },
);
assertPlaylistItemsResponseSchema(playlistItemsResponseSchema);

/** One page of a playlist's items. `hiddenCount` is how many of the playlist's items the profile's policy keeps out of the list, and `counts` totals the filtered items per type. */
export const PlaylistItemsResponseSchema = playlistItemsResponseSchema;

/** The `include` values `GET /me/playlists/:id/items` accepts; `metadata` adds each title's card, and `state` together with `metadata` adds the profile's watch state to each card. */
export const PLAYLIST_ITEM_INCLUDES = ["metadata", "state"] as const;

export type PlaylistItemInclude = (typeof PLAYLIST_ITEM_INCLUDES)[number];

/**
 * `GET /me/playlists/:id/items`: a page of items; `include=metadata` adds each
 * title's card (`fields` projects it; `state` together with `metadata` adds
 * the profile's watch state to each card). The catalog filters narrow the
 * items of any list, the default list included; `watched` is scoped to the
 * active profile server-side. `libraryIds` and `genreIds` are comma-separated
 * ids: the server trims blank entries and refuses a filter holding more than
 * 500 values (`validation.filter_too_many_values`); `q` is capped at 200
 * characters here. `sortBy` defaults to the list's own order (`position`);
 * `addedAt` orders by when a title was put on the list, with `sortOrder`
 * (default `asc`) choosing the direction.
 */
export const PlaylistItemsQuerySchema = t.Composite(
	[
		PaginationQuerySchema,
		IncludeQuerySchema,
		FieldsQuerySchema,
		t.Object({
			q: t.Optional(t.String({ maxLength: 200 })),
			type: t.Optional(CatalogMediaTypeSchema),
			/** Comma-separated library ids; the server accepts at most 500 values. */
			libraryIds: t.Optional(t.String()),
			/** Comma-separated genre ids; the server accepts at most 500 values. */
			genreIds: t.Optional(t.String()),
			yearFrom: t.Optional(t.Numeric()),
			yearTo: t.Optional(t.Numeric()),
			watched: t.Optional(BooleanFilterSchema),
			sortBy: t.Optional(t.Union([t.Literal("position"), t.Literal("addedAt")])),
			sortOrder: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
		}),
	],
	{
		$id: "PlaylistItemsQuery",
	},
);

export type PlaylistItemsQuery = typeof PlaylistItemsQuerySchema.static;

export const CreatePlaylistRequestSchema = t.Object(
	{
		name: t.String({ minLength: 1, maxLength: 200 }),
		description: t.Optional(t.Nullable(t.String({ maxLength: 1000 }))),
		/** Defaults to true on the server. */
		autoRemoveWatched: t.Optional(t.Boolean()),
	},
	{ $id: "CreatePlaylistRequest" },
);

export type CreatePlaylistRequest = typeof CreatePlaylistRequestSchema.static;

export const RenamePlaylistRequestSchema = t.Object(
	{
		name: t.String({ minLength: 1, maxLength: 200 }),
	},
	{ $id: "RenamePlaylistRequest" },
);

export type RenamePlaylistRequest = typeof RenamePlaylistRequestSchema.static;

/** Merge-patch of a playlist: rename it, toggle remove-after-watched, or both. The system default list has no name to send. */
export const UpdatePlaylistRequestSchema = t.Object(
	{
		name: t.Optional(t.String({ minLength: 1, maxLength: 200 })),
		autoRemoveWatched: t.Optional(t.Boolean()),
	},
	{ $id: "UpdatePlaylistRequest" },
);

export type UpdatePlaylistRequest = typeof UpdatePlaylistRequestSchema.static;

export const AddPlaylistItemRequestSchema = t.Object(
	{
		metadataId: t.String({ minLength: 1 }),
	},
	{ $id: "AddPlaylistItemRequest" },
);

export type AddPlaylistItemRequest = typeof AddPlaylistItemRequestSchema.static;

/** The item ids of one playlist in their new order. Each id appears once. The cap covers a full page of the uncapped default list; the server requires exactly the visible items. */
export const ReorderPlaylistItemsRequestSchema = t.Object(
	{
		itemIds: t.Array(t.String({ minLength: 1 }), { maxItems: PLAYLIST_REORDER_MAX_ITEMS, uniqueItems: true }),
	},
	{ $id: "ReorderPlaylistItemsRequest" },
);

export type ReorderPlaylistItemsRequest = typeof ReorderPlaylistItemsRequestSchema.static;

/** `POST /me/playlists/default/items/bulk-create` and `bulk-delete` — the titles to put on or take off the default list. The default list has no item cap, so neither does this body. */
export const DefaultListBulkBodySchema = t.Object(
	{
		metadataIds: t.Array(t.String({ minLength: 1, maxLength: 128 }), { minItems: 1 }),
	},
	{ $id: "DefaultListBulkBody" },
);

export type DefaultListBulkBody = typeof DefaultListBulkBodySchema.static;

export const DefaultListBulkResponseSchema = t.Object(
	{
		success: t.Literal(true),
		added: t.Integer({ minimum: 0 }),
		removed: t.Integer({ minimum: 0 }),
	},
	{ $id: "DefaultListBulkResponse" },
);

export type DefaultListBulkResponse = typeof DefaultListBulkResponseSchema.static;

/** `DELETE /me/playlists/default/items` — empties the default list of the active profile; the list itself stays. */
export const ClearDefaultListResponseSchema = t.Object(
	{
		success: t.Literal(true),
		removed: t.Integer({ minimum: 0 }),
	},
	{ $id: "ClearDefaultListResponse" },
);

export type ClearDefaultListResponse = typeof ClearDefaultListResponseSchema.static;
