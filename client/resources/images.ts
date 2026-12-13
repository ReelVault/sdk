import type { ImageQuery } from "@sdk/common/images";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class ImagesClient extends BaseResource {
	getById(imageId: string, query?: ImageQuery, requestOptions?: RequestOptions): Promise<Blob> {
		return this._get<Blob>(`/images/${this.segment(imageId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Absolute image URL. It carries no credentials — loading it requires the session cookie (see `apiUrl`). */
	getUrlById(imageId: string, query?: ImageQuery): string {
		const url = this.apiUrl(`/images/${this.segment(imageId)}`);
		if (query) {
			for (const [key, value] of Object.entries(query)) {
				if (value !== undefined) url.searchParams.set(key, String(value));
			}
		}

		return url.toString();
	}

	delete(imageId: string, deleteFile?: boolean, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/images/${this.segment(imageId)}`, {
			query: deleteFile ? { deleteFile: "true" } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
