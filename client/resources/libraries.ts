import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type {
	CreateLibrary,
	IgnoredSidecarAsset,
	LibraryByIdQuery,
	LibraryByIdResponse,
	LibraryDetail,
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
import type { RequestOptions } from "../core/types";

export class LibrariesClient extends BaseResource {
	list<F extends string>(query?: LibraryListQuery<F>, requestOptions?: RequestOptions): Promise<Page<SelectFields<LibraryListItem, F>>> {
		return this._get("/libraries", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	create<F extends string>(
		body: CreateLibrary,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._post("/libraries", {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	get<F extends string>(
		libraryId: string,
		query?: LibraryByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<LibraryByIdResponse, F>> {
		return this._get(`/libraries/${this.segment(libraryId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The full detail, every other library included (`siblings=true` on the same route as `get`). */
	getWithSiblings<F extends string>(
		libraryId: string,
		query?: LibraryByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<LibraryDetail, F>> {
		return this._get(`/libraries/${this.segment(libraryId)}`, {
			query: { ...query, siblings: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update<F extends string>(
		libraryId: string,
		body: UpdateLibrary,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<LibraryWithRelations, F>> {
		return this._patch(`/libraries/${this.segment(libraryId)}`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Sets the order libraries are listed in: each id's position becomes its sort order. Name every library exactly once. */
	reorder(libraryIds: string[], requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>("/libraries/order", {
			body: { libraryIds },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	delete(libraryId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/libraries/${this.segment(libraryId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Uploads and optimizes an image for the library, replacing its previous image. */
	uploadImage(libraryId: string, file: Blob, requestOptions?: RequestOptions): Promise<LibraryImageResponse> {
		const body = new FormData();
		body.set("file", file, "library.upload");

		return this._put(`/libraries/${this.segment(libraryId)}/image`, {
			body,
			skipRetry: true,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes the library image; clients fall back to the library name's initials. */
	deleteImage(libraryId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/libraries/${this.segment(libraryId)}/image`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Uploads the library icon image, replacing the previous uploaded icon. The reply carries the stored `icon` value. */
	uploadLibraryIcon(libraryId: string, file: Blob, requestOptions?: RequestOptions): Promise<LibraryIconResponse> {
		const body = new FormData();
		body.set("file", file, "library-icon.upload");

		return this._put(`/libraries/${this.segment(libraryId)}/icon`, {
			body,
			skipRetry: true,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Removes the uploaded icon; the library falls back to the default icon of its type. */
	deleteLibraryIcon(libraryId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/libraries/${this.segment(libraryId)}/icon`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * Absolute URL of the uploaded icon. Pass the library's `icon` value as `version` so a replaced
	 * icon is not served from cache. The URL carries no credentials — loading it requires the
	 * session cookie (see `apiUrl`).
	 */
	getLibraryIconUrl(libraryId: string, version?: string): string {
		const url = this.apiUrl(`/libraries/${this.segment(libraryId)}/icon`);
		if (version !== undefined) url.searchParams.set("v", version);

		return url.toString();
	}

	scan(libraryId: string, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post(`/libraries/${this.segment(libraryId)}/scan`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkScan(requestOptions?: RequestOptions): Promise<LibraryScanAllResponse> {
		return this._post("/libraries/bulk-scan", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	cancelScan(libraryId: string, requestOptions?: RequestOptions): Promise<LibraryScanCancelResponse> {
		return this._delete(`/libraries/${this.segment(libraryId)}/scan`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	scanPath(libraryId: string, pathId: string, requestOptions?: RequestOptions): Promise<OperationQueuedResponse> {
		return this._post(`/libraries/${this.segment(libraryId)}/paths/${this.segment(pathId)}/scan`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listIgnoredAssets(libraryId: string, requestOptions?: RequestOptions): Promise<IgnoredSidecarAsset[]> {
		return this._get(`/libraries/${this.segment(libraryId)}/sidecar-assets`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
