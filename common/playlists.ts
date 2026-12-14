import { PaginatedResponseSchema } from "./api";
import { FieldsQuerySchema, IncludeQuerySchema } from "./contract/filters";
import { PaginationQuerySchema } from "./contract/pagination";
import { MetadataWithRelationSchema } from "./metadata.types";
import { MetadataStateSchema } from "./metadata-state";
import { MAX_PLAYLIST_ITEMS } from "./playlists.constants";
import { t } from "./schema-t";

export { MAX_PLAYLIST_ITEMS, MAX_PLAYLISTS_PER_PROFILE } from "./playlists.constants";

export const PlaylistSchema = t.Object(
	{
		id: t.String(),
		name: t.String({ minLength: 1, maxLength: 200 }),
		description: t.Nullable(t.String({ maxLength: 1000 })),
		/** Items the playlist holds, including the ones hidden from the profile. */
		itemCount: t.Integer({ minimum: 0, maximum: MAX_PLAYLIST_ITEMS }),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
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
		addedAt: t.String({ format: "date-time" }),
		/** The title's card, present when the list was asked for `include=metadata`; `fields` projects it. */
		metadata: t.Optional(PlaylistMetadataCardSchema),
	},
	{ $id: "PlaylistItem" },
);

export type PlaylistItem = typeof PlaylistItemSchema.static;

export const PlaylistPageSchema = PaginatedResponseSchema(PlaylistSchema);

export type PlaylistPage = typeof PlaylistPageSchema.static;

/** One page of a playlist's items. `hiddenCount` is how many of the playlist's items the profile's policy keeps out of the list. */
export const PlaylistItemsResponseSchema = t.Object(
	{
		...PaginatedResponseSchema(PlaylistItemSchema).properties,
		hiddenCount: t.Integer({ minimum: 0 }),
	},
	{ $id: "PlaylistItemsResponse" },
);

/** The `include` values `GET /me/playlists/:id/items` accepts; `metadata` adds each title's card, and `state` together with `metadata` adds the profile's watch state to each card. */
export type PlaylistItemInclude = "metadata" | "state";

/** `GET /me/playlists/:id/items`: a page of items; `include=metadata` adds each title's card (`fields` projects it; `state` together with `metadata` adds the profile's watch state to each card). */
export const PlaylistItemsQuerySchema = t.Composite([PaginationQuerySchema, IncludeQuerySchema, FieldsQuerySchema], {
	$id: "PlaylistItemsQuery",
});

export type PlaylistItemsQuery = typeof PlaylistItemsQuerySchema.static;

export type PlaylistItemsResponse = typeof PlaylistItemsResponseSchema.static;

export const CreatePlaylistRequestSchema = t.Object(
	{
		name: t.String({ minLength: 1, maxLength: 200 }),
		description: t.Optional(t.Nullable(t.String({ maxLength: 1000 }))),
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

export const AddPlaylistItemRequestSchema = t.Object(
	{
		metadataId: t.String({ minLength: 1 }),
	},
	{ $id: "AddPlaylistItemRequest" },
);

export type AddPlaylistItemRequest = typeof AddPlaylistItemRequestSchema.static;

/** The item ids of one playlist in their new order. Each id appears once, and the list is capped at the item limit. */
export const ReorderPlaylistItemsRequestSchema = t.Object(
	{
		itemIds: t.Array(t.String({ minLength: 1 }), { maxItems: MAX_PLAYLIST_ITEMS, uniqueItems: true }),
	},
	{ $id: "ReorderPlaylistItemsRequest" },
);

export type ReorderPlaylistItemsRequest = typeof ReorderPlaylistItemsRequestSchema.static;
