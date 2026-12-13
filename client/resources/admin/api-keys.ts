import type { ApiKey, ApiKeyCreated, CreateApiKeyRequest, UpdateApiKeyRequest } from "@sdk/common/api-keys";
import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

export class AdminApiKeysClient extends BaseResource {
	getApiKeys(requestOptions?: RequestOptions): Promise<ApiKey[]> {
		return this._get("/admin/api-keys", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	createApiKey(body: CreateApiKeyRequest, requestOptions?: RequestOptions): Promise<ApiKeyCreated> {
		return this._post("/admin/api-keys", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateApiKey(id: string, body: UpdateApiKeyRequest, requestOptions?: RequestOptions): Promise<ApiKey> {
		return this._patch(`/admin/api-keys/${this.segment(id)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	rotateApiKey(id: string, requestOptions?: RequestOptions): Promise<ApiKeyCreated> {
		return this._post(`/admin/api-keys/${this.segment(id)}/rotate`, {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	revokeApiKey(id: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/api-keys/${this.segment(id)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
