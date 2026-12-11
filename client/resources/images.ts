import type { SuccessResponse } from "@sdk/common/api";
import type { ImageQuery } from "@sdk/common/images";
import { BaseResource } from "../core/base-resource";

export class ImagesClient extends BaseResource {
	getById(imageId: string, query?: ImageQuery): Promise<Blob> {
		return this._get<Blob>(`/images/${imageId}`, { query });
	}

	getUrlById(imageId: string, query?: ImageQuery): string {
		const url = this.apiUrl(`/images/${imageId}`);
		if (query) {
			for (const [key, value] of Object.entries(query)) {
				if (value !== undefined) url.searchParams.set(key, String(value));
			}
		}

		return url.toString();
	}

	delete(imageId: string, deleteFile?: boolean): Promise<SuccessResponse> {
		return this._delete(`/images/${imageId}`, {
			query: deleteFile ? { deleteFile: "true" } : undefined,
		});
	}
}
