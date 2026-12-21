import type { ApiKey, ApiKeyCreated, CreateApiKeyRequest, UpdateApiKeyRequest } from "@sdk/common/api-keys";

import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

export class AdminApiKeysClient extends BaseResource {
	list(requestOptions?: RequestOptions): Promise<ApiKey[]> {
		return this._get("/admin/api-keys", {
			requestOptions,
		});
	}

	create(body: CreateApiKeyRequest, requestOptions?: RequestOptions): Promise<ApiKeyCreated> {
		return this._post("/admin/api-keys", {
			body,
			requestOptions,
		});
	}

	update(id: string, body: UpdateApiKeyRequest, requestOptions?: RequestOptions): Promise<ApiKey> {
		return this._patch(`/admin/api-keys/${this.segment(id)}`, {
			body,
			requestOptions,
		});
	}

	rotateApiKey(id: string, requestOptions?: RequestOptions): Promise<ApiKeyCreated> {
		return this._post(`/admin/api-keys/${this.segment(id)}/rotate`, {
			body: undefined,
			requestOptions,
		});
	}

	delete(id: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/api-keys/${this.segment(id)}`, {
			requestOptions,
		});
	}
}
