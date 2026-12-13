import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { PaginatedResponse } from "@sdk/common/contract/pagination";
import type {
	CreateLibrary,
	IgnoredSidecarAsset,
	LibraryByIdQuery,
	LibraryByIdResponse,
	LibraryImageResponse,
	LibraryListItem,
	LibraryListQuery,
	LibraryWithRelations,
	UpdateLibrary,
} from "@sdk/common/library.types";
import type { LibraryScanAllResponse, LibraryScanCancelResponse } from "@sdk/common/library-scan";
import type { LibraryIconResponse } from "@sdk/common/operation-results";
import type { OperationQueuedResponse } from "@sdk/common/workers";
import { BaseResource } from "../core/base-resource";

export class LibrariesClient extends BaseResource {
	getAll<F extends string>(query?: LibraryListQuery<F>): Promise<PaginatedResponse<SelectFields<LibraryListItem, F>>> {
		return this._get("/libraries", { query });
	}

	create<F extends string>(body: CreateLibrary, query?: FieldsQuery<F>): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._post("/libraries", { body, query });
	}

	getById<F extends string>(libraryId: string, query?: LibraryByIdQuery<F>): Promise<SelectFields<LibraryByIdResponse, F>> {
		return this._get(`/libraries/${this.segment(libraryId)}`, { query });
	}

	update<F extends string>(libraryId: string, body: UpdateLibrary, query?: FieldsQuery<F>): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._patch(`/libraries/${this.segment(libraryId)}`, { body, query });
	}

	/** Sets the order libraries are listed in: each id's position becomes its sort order. Name every library exactly once. */
	reorder(libraryIds: string[]): Promise<void> {
		return this._put<void>("/libraries/order", { body: { libraryIds } });
	}

	delete(libraryId: string): Promise<void> {
		return this._delete<void>(`/libraries/${this.segment(libraryId)}`);
	}

	/** Uploads and optimizes an image for the library, replacing its previous image. */
	uploadImage(libraryId: string, file: Blob): Promise<LibraryImageResponse> {
		const body = new FormData();
		body.set("file", file, "library.upload");

		return this._put(`/libraries/${this.segment(libraryId)}/image`, { body, skipRetry: true });
	}

	/** Removes the library image; clients fall back to the library name's initials. */
	removeImage(libraryId: string): Promise<void> {
		return this._delete<void>(`/libraries/${this.segment(libraryId)}/image`);
	}

	/** Uploads the library icon image, replacing the previous uploaded icon. The reply carries the stored `icon` value. */
	uploadLibraryIcon(libraryId: string, file: Blob): Promise<LibraryIconResponse> {
		const body = new FormData();
		body.set("file", file, "library-icon.upload");

		return this._put(`/libraries/${this.segment(libraryId)}/icon`, { body, skipRetry: true });
	}

	/** Removes the uploaded icon; the library falls back to the default icon of its type. */
	deleteLibraryIcon(libraryId: string): Promise<void> {
		return this._delete<void>(`/libraries/${this.segment(libraryId)}/icon`);
	}

	/**
	 * Absolute URL of the uploaded icon. Pass the library's `icon` value as `version` so a replaced
	 * icon is not served from cache. The URL carries no credentials — loading it requires the
	 * session cookie (see `apiUrl`).
	 */
	libraryIconUrl(libraryId: string, version?: string): string {
		const url = this.apiUrl(`/libraries/${this.segment(libraryId)}/icon`);
		if (version !== undefined) url.searchParams.set("v", version);

		return url.toString();
	}

	scan(libraryId: string): Promise<OperationQueuedResponse> {
		return this._post(`/libraries/${this.segment(libraryId)}/scan`, { body: undefined });
	}

	scanAll(): Promise<LibraryScanAllResponse> {
		return this._post("/libraries/bulk-scan", { body: undefined });
	}

	cancelScans(libraryId: string): Promise<LibraryScanCancelResponse> {
		return this._delete(`/libraries/${this.segment(libraryId)}/scan`);
	}

	scanPath(libraryId: string, pathId: string): Promise<OperationQueuedResponse> {
		return this._post(`/libraries/${this.segment(libraryId)}/paths/${this.segment(pathId)}/scan`, { body: undefined });
	}

	getIgnoredAssets(libraryId: string): Promise<IgnoredSidecarAsset[]> {
		return this._get(`/libraries/${this.segment(libraryId)}/sidecar-assets`);
	}
}
