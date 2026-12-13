import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { MetadataWithRelation } from "@sdk/common/metadata.types";
import type { MetadataState } from "@sdk/common/metadata-state";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type {
	AddPlaylistItemRequest,
	CreatePlaylistRequest,
	Playlist,
	PlaylistItem,
	PlaylistItemInclude,
	PlaylistItemsQuery,
	PlaylistItemsResponse,
	PlaylistPage,
	RenamePlaylistRequest,
	ReorderPlaylistItemsRequest,
} from "@sdk/common/playlists";
import { BaseResource } from "../core/base-resource";

/** A playlist item whose `metadata` card holds exactly the fields asked for with `fields`. */
export type PlaylistItemWithCard<F extends string = string> = Omit<PlaylistItem, "metadata"> & {
	metadata?: (SelectFields<MetadataWithRelation, F> & { state?: MetadataState }) | undefined;
};

/** One page of a playlist's items, each carrying the card `include=metadata` asked for. */
export type PlaylistItemsWithCardsResponse<F extends string = string> = Omit<PlaylistItemsResponse, "data"> & {
	data: Array<PlaylistItemWithCard<F>>;
};

export class PlaylistsClient extends BaseResource {
	/** One playlist of the active profile; `404` for another profile's. */
	get(playlistId: string): Promise<Playlist> {
		return this._get(`/me/playlists/${this.segment(playlistId)}`);
	}

	/** One page of the active profile's playlists. */
	list(query?: PaginationQuery): Promise<PlaylistPage> {
		return this._get("/me/playlists", { query });
	}

	create(body: CreatePlaylistRequest): Promise<Playlist> {
		return this._post("/me/playlists", { body });
	}

	rename(playlistId: string, body: RenamePlaylistRequest): Promise<Playlist> {
		return this._patch(`/me/playlists/${this.segment(playlistId)}`, { body });
	}

	/** Deletes the playlist. The titles it referred to stay in the library. */
	delete(playlistId: string): Promise<void> {
		return this._delete<void>(`/me/playlists/${this.segment(playlistId)}`);
	}

	/** One page of a playlist's items in playlist order, with the count the profile's policy hides. `include: ["metadata"]` adds each title's card. */
	listItems<F extends string>(
		playlistId: string,
		query?: Omit<PlaylistItemsQuery, "include"> & { include?: PlaylistItemInclude[] | undefined } & FieldsQuery<F>,
	): Promise<PlaylistItemsWithCardsResponse<F>> {
		return this._get(`/me/playlists/${this.segment(playlistId)}/items`, { query });
	}

	addItem(playlistId: string, body: AddPlaylistItemRequest): Promise<PlaylistItem> {
		return this._post(`/me/playlists/${this.segment(playlistId)}/items`, { body });
	}

	removeItem(playlistId: string, itemId: string): Promise<void> {
		return this._delete<void>(`/me/playlists/${this.segment(playlistId)}/items/${this.segment(itemId)}`);
	}

	/** Saves the new order of a playlist's items. */
	reorder(playlistId: string, body: ReorderPlaylistItemsRequest): Promise<void> {
		return this._put<void>(`/me/playlists/${this.segment(playlistId)}/items/order`, { body });
	}
}
