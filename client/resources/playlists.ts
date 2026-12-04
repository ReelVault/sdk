import type { SuccessResponse } from "@sdk/common/api";
import type { PaginationQuery } from "@sdk/common/pagination";
import type {
	AddPlaylistItemRequest,
	CreatePlaylistRequest,
	Playlist,
	PlaylistItem,
	PlaylistItemsResponse,
	PlaylistPage,
	RenamePlaylistRequest,
	ReorderPlaylistItemsRequest,
} from "@sdk/common/playlists";
import { BaseResource } from "../core/base-resource";

export class PlaylistsClient extends BaseResource {
	/** One page of the active profile's playlists. */
	list(query?: PaginationQuery): Promise<PlaylistPage> {
		return this._get("/playlists", { query });
	}

	create(body: CreatePlaylistRequest): Promise<Playlist> {
		return this._post("/playlists", { body });
	}

	rename(playlistId: string, body: RenamePlaylistRequest): Promise<Playlist> {
		return this._patch(`/playlists/${playlistId}`, { body });
	}

	/** Deletes the playlist. The titles it referred to stay in the library. */
	delete(playlistId: string): Promise<SuccessResponse> {
		return this._delete(`/playlists/${playlistId}`);
	}

	/** One page of a playlist's items in playlist order, with the count the profile's policy hides. */
	listItems(playlistId: string, query?: PaginationQuery): Promise<PlaylistItemsResponse> {
		return this._get(`/playlists/${playlistId}/items`, { query });
	}

	addItem(playlistId: string, body: AddPlaylistItemRequest): Promise<PlaylistItem> {
		return this._post(`/playlists/${playlistId}/items`, { body });
	}

	removeItem(playlistId: string, itemId: string): Promise<SuccessResponse> {
		return this._delete(`/playlists/${playlistId}/items/${itemId}`);
	}

	/** Saves the new order of a playlist's items. */
	reorder(playlistId: string, body: ReorderPlaylistItemsRequest): Promise<SuccessResponse> {
		return this._put(`/playlists/${playlistId}/items/order`, { body });
	}
}
