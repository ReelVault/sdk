import type {
	LibraryHealthResponse,
	LibraryImageResponse,
	LibraryScanAllResponse,
	LibraryScanCancelResponse,
	LibraryScanProgressResponse,
	OperationQueuedResponse,
} from "@sdk/common";
import type { SuccessResponse } from "@sdk/common/api";
import type { FieldsQuery, SelectFields } from "@sdk/common/fields";
import type { CreateLibrary, LibraryFilters, LibrarySorting, LibraryWithRelations, UpdateLibrary } from "@sdk/common/library.types";
import type { LibraryIconResponse } from "@sdk/common/operation-results";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import { BaseResource } from "../core/base-resource";

export class LibrariesClient extends BaseResource {
	getAll<F extends string>(
		query?: PaginationQuery & FieldsQuery<F> & LibrarySorting & LibraryFilters,
	): Promise<PaginatedResponse<SelectFields<LibraryWithRelations, F>>> {
		return this._get("/libraries", { query });
	}

	create<F extends string>(body: CreateLibrary, query?: FieldsQuery<F>): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._post("/libraries", { body, query });
	}

	getById<F extends string>(libraryId: string, query?: FieldsQuery<F>): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._get(`/libraries/${libraryId}`, { query });
	}

	update<F extends string>(libraryId: string, body: UpdateLibrary, query?: FieldsQuery<F>): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._patch(`/libraries/${libraryId}`, { body, query });
	}

	/** Sets the order libraries are listed in: each id's position becomes its sort order. Name every library exactly once. */
	reorder(libraryIds: string[]): Promise<SuccessResponse> {
		return this._put("/libraries/order", { body: { libraryIds } });
	}

	delete(libraryId: string): Promise<SuccessResponse> {
		return this._delete(`/libraries/${libraryId}`);
	}

	/** Uploads and optimizes an image for the library, replacing its previous image. */
	uploadImage(libraryId: string, file: Blob): Promise<LibraryImageResponse> {
		const body = new FormData();
		body.set("file", file, "library.upload");

		return this._post(`/libraries/${libraryId}/image`, { body, skipRetry: true });
	}

	/** Removes the library image; clients fall back to the library name's initials. */
	removeImage(libraryId: string): Promise<SuccessResponse> {
		return this._delete(`/libraries/${libraryId}/image`);
	}

	/** Uploads the library icon image, replacing the previous uploaded icon. The reply carries the stored `icon` value. */
	uploadLibraryIcon(libraryId: string, file: Blob): Promise<LibraryIconResponse> {
		const body = new FormData();
		body.set("file", file, "library-icon.upload");

		return this._put(`/libraries/${libraryId}/icon`, { body, skipRetry: true });
	}

	/** Removes the uploaded icon; the library falls back to the default icon of its type. */
	deleteLibraryIcon(libraryId: string): Promise<SuccessResponse> {
		return this._delete(`/libraries/${libraryId}/icon`);
	}

	/** Absolute URL of the uploaded icon. Pass the library's `icon` value as `version` so a replaced icon is not served from cache. */
	libraryIconUrl(libraryId: string, version?: string): string {
		const url = this.apiUrl(`/libraries/${libraryId}/icon`);
		if (version !== undefined) url.searchParams.set("v", version);

		return url.toString();
	}

	scan(libraryId: string): Promise<OperationQueuedResponse> {
		return this._post(`/libraries/${libraryId}/scan`, { body: undefined });
	}

	scanAll(): Promise<LibraryScanAllResponse> {
		return this._post("/libraries/scan", { body: undefined });
	}

	cancelScans(libraryId: string): Promise<LibraryScanCancelResponse> {
		return this._post(`/libraries/${libraryId}/scan/cancel`, { body: undefined });
	}

	scanPath(libraryId: string, pathId: string): Promise<OperationQueuedResponse> {
		return this._post(`/libraries/${libraryId}/paths/${pathId}/scan`, { body: undefined });
	}

	/** Every library's paths as they are now: whether each exists and whether the watcher covers it. */
	getHealth(): Promise<LibraryHealthResponse> {
		return this._get("/libraries/health");
	}

	getIgnoredAssets(libraryId: string): Promise<Array<{ path: string; fileName: string; reason: string }>> {
		return this._get(`/libraries/${libraryId}/metadata-sidecars/assets`);
	}

	/** Libraries whose scan is queued or running, with its progress; empty when no scan is active. */
	getScanProgress(): Promise<LibraryScanProgressResponse> {
		return this._get("/libraries/scan-progress");
	}
}
