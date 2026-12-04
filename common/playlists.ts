import { t } from "elysia";
import { PaginatedResponseSchema } from "./api";

/** Most playlists one profile may own. */
export const MAX_PLAYLISTS_PER_PROFILE = 100;

/** Most items one playlist may hold. */
export const MAX_PLAYLIST_ITEMS = 500;

export const PlaylistSchema = t.Object({
	id: t.String(),
	name: t.String({ minLength: 1, maxLength: 200 }),
	description: t.Nullable(t.String({ maxLength: 1000 })),
	/** Items the playlist holds, including the ones hidden from the profile. */
	itemCount: t.Integer({ minimum: 0, maximum: MAX_PLAYLIST_ITEMS }),
	createdAt: t.String({ format: "date-time" }),
	updatedAt: t.String({ format: "date-time" }),
});

export type Playlist = typeof PlaylistSchema.static;

/** `unavailable` marks a title with no playable file left. The item stays in the playlist and is not dropped. */
export const PlaylistItemStatusSchema = t.Union([t.Literal("playable"), t.Literal("unavailable")]);

export type PlaylistItemStatus = typeof PlaylistItemStatusSchema.static;

export const PlaylistItemSchema = t.Object({
	id: t.String(),
	/** The movie or episode the item refers to. Playback picks the playable file at play time. */
	metadataId: t.String({ minLength: 1 }),
	position: t.Integer({ minimum: 0 }),
	status: PlaylistItemStatusSchema,
	addedAt: t.String({ format: "date-time" }),
});

export type PlaylistItem = typeof PlaylistItemSchema.static;

export const PlaylistPageSchema = PaginatedResponseSchema(PlaylistSchema);

export type PlaylistPage = typeof PlaylistPageSchema.static;

/** One page of a playlist's items. `hiddenCount` is how many of the playlist's items the profile's policy keeps out of the list. */
export const PlaylistItemsResponseSchema = t.Object({
	...PaginatedResponseSchema(PlaylistItemSchema).properties,
	hiddenCount: t.Integer({ minimum: 0 }),
});

export type PlaylistItemsResponse = typeof PlaylistItemsResponseSchema.static;

export const CreatePlaylistRequestSchema = t.Object({
	name: t.String({ minLength: 1, maxLength: 200 }),
	description: t.Optional(t.Nullable(t.String({ maxLength: 1000 }))),
});

export type CreatePlaylistRequest = typeof CreatePlaylistRequestSchema.static;

export const RenamePlaylistRequestSchema = t.Object({
	name: t.String({ minLength: 1, maxLength: 200 }),
});

export type RenamePlaylistRequest = typeof RenamePlaylistRequestSchema.static;

export const AddPlaylistItemRequestSchema = t.Object({
	metadataId: t.String({ minLength: 1 }),
});

export type AddPlaylistItemRequest = typeof AddPlaylistItemRequestSchema.static;

/** The item ids of one playlist in their new order. Each id appears once, and the list is capped at the item limit. */
export const ReorderPlaylistItemsRequestSchema = t.Object({
	itemIds: t.Array(t.String({ minLength: 1 }), { maxItems: MAX_PLAYLIST_ITEMS, uniqueItems: true }),
});

export type ReorderPlaylistItemsRequest = typeof ReorderPlaylistItemsRequestSchema.static;
