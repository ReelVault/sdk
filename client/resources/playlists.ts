import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type { MetadataWithRelation } from "@sdk/common/metadata.types";
import type { MetadataState } from "@sdk/common/metadata-state";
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
import type { RequestOptions } from "../core/types";

/** A playlist item whose `metadata` card holds exactly the fields asked for with `fields`, plus the `id` the server always adds so the card can be matched to its item. */
export type PlaylistItemWithCard<F extends string = string> = Omit<PlaylistItem, "metadata"> & {
	metadata?: (SelectFields<MetadataWithRelation, F> & { id: string; state?: MetadataState }) | undefined;
};

/** One page of a playlist's items, each carrying the card `include=metadata` asked for. */
export type PlaylistItemsWithCardsResponse<F extends string = string> = Omit<PlaylistItemsResponse, "data"> & {
	data: Array<PlaylistItemWithCard<F>>;
};

export class PlaylistsClient extends BaseResource {
	/** One playlist of the active profile; `404` for another profile's. */
	get(playlistId: string, requestOptions?: RequestOptions): Promise<Playlist> {
		return this._get(`/me/playlists/${this.segment(playlistId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** One page of the active profile's playlists. */
	list(query?: PaginationQuery, requestOptions?: RequestOptions): Promise<PlaylistPage> {
		return this._get("/me/playlists", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	create(body: CreatePlaylistRequest, requestOptions?: RequestOptions): Promise<Playlist> {
		return this._post("/me/playlists", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	rename(playlistId: string, body: RenamePlaylistRequest, requestOptions?: RequestOptions): Promise<Playlist> {
		return this._patch(`/me/playlists/${this.segment(playlistId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Deletes the playlist. The titles it referred to stay in the library. */
	delete(playlistId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/playlists/${this.segment(playlistId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** One page of a playlist's items in playlist order, with the count the profile's policy hides. `include: ["metadata"]` adds each title's card; together with `metadata`, `"state"` adds the profile's watch state to each card. */
	listItems<F extends string>(
		playlistId: string,
		query?: Omit<PlaylistItemsQuery, "include"> & { include?: PlaylistItemInclude[] | undefined } & FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<PlaylistItemsWithCardsResponse<F>> {
		return this._get(`/me/playlists/${this.segment(playlistId)}/items`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	addItem(playlistId: string, body: AddPlaylistItemRequest, requestOptions?: RequestOptions): Promise<PlaylistItem> {
		return this._post(`/me/playlists/${this.segment(playlistId)}/items`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	removeItem(playlistId: string, itemId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/playlists/${this.segment(playlistId)}/items/${this.segment(itemId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Saves the new order of a playlist's items. */
	reorder(playlistId: string, body: ReorderPlaylistItemsRequest, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/me/playlists/${this.segment(playlistId)}/items/order`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
