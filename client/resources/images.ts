import type { ImageQuery } from "@sdk/common/images";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";
import { appendQueryParams, encodePathSegment } from "../core/url";
import { assertValidPath } from "../core/validation";

/**
 * The versioned path of an image, for frontends that build the URL
 * themselves (a native image cache, a custom player) without a client
 * instance: prepend the server base address to use it. The id is encoded as
 * one path segment — an id that is empty, a dot segment (raw or
 * percent-encoded) or unencodable refuses with `ReelVaultValidationError`
 * thrown synchronously, exactly as `ImagesClient.getUrl` refuses it.
 * Loading the URL requires the session cookie (see `ImagesClient.getUrl`).
 */
export function imageUrl(imageId: string): string {
	const path = imageResourcePath(imageId);
	assertValidPath(path);

	return `/v1${path}`;
}

/** The one image resource path (no `/v1` prefix): the id encoded as a single segment. */
function imageResourcePath(imageId: string): string {
	return `/images/${encodePathSegment(imageId)}`;
}

export class ImagesClient extends BaseResource {
	get(imageId: string, query?: ImageQuery, requestOptions?: RequestOptions): Promise<Blob> {
		return this._get<Blob>(`/images/${this.segment(imageId)}`, {
			query,
			requestOptions,
		});
	}

	/**
	 * Absolute image URL. It carries no credentials — loading it requires the session cookie (see `apiUrl`).
	 * Query values go through the shared serializer, so a non-finite number refuses
	 * with `ReelVaultValidationError` (path = the parameter name) instead of
	 * reaching the wire as `width=NaN`, exactly like `get`.
	 */
	getUrl(imageId: string, query?: ImageQuery): string {
		const url = this.apiUrl(imageResourcePath(imageId));
		if (query) appendQueryParams(url.searchParams, query, { url: url.toString() });

		return url.toString();
	}

	/**
	 * Delete an image. The server always removes its physical file too, so
	 * there is no metadata-only mode to ask for.
	 */
	delete(imageId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/images/${this.segment(imageId)}`, {
			requestOptions,
		});
	}
}
