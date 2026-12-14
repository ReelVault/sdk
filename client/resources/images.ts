import type { ImageQuery } from "@sdk/common/images";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";
import { appendQueryParams } from "../core/url";

export class ImagesClient extends BaseResource {
	getById(imageId: string, query?: ImageQuery, requestOptions?: RequestOptions): Promise<Blob> {
		return this._get<Blob>(`/images/${this.segment(imageId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * Absolute image URL. It carries no credentials — loading it requires the session cookie (see `apiUrl`).
	 * Query values go through the shared serializer, so a non-finite number refuses
	 * with `ReelVaultValidationError` (path = the parameter name) instead of
	 * reaching the wire as `width=NaN`, exactly like `getById`.
	 */
	getUrlById(imageId: string, query?: ImageQuery): string {
		const url = this.apiUrl(`/images/${this.segment(imageId)}`);
		if (query) appendQueryParams(url.searchParams, query, { url: url.toString() });

		return url.toString();
	}

	/**
	 * Delete an image. The server always removes its physical file too, so
	 * there is no metadata-only mode to ask for.
	 */
	delete(imageId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/images/${this.segment(imageId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
