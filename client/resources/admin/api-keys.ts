import type { ApiKey, ApiKeyCreated, CreateApiKeyRequest, UpdateApiKeyRequest } from "@sdk/common/api-keys";
import { BaseResource } from "../../core/base-resource";

export class AdminApiKeysClient extends BaseResource {
	getApiKeys(): Promise<ApiKey[]> {
		return this._get("/admin/api-keys");
	}

	createApiKey(body: CreateApiKeyRequest): Promise<ApiKeyCreated> {
		return this._post("/admin/api-keys", { body });
	}

	updateApiKey(id: string, body: UpdateApiKeyRequest): Promise<ApiKey> {
		return this._patch(`/admin/api-keys/${this.segment(id)}`, { body });
	}

	rotateApiKey(id: string): Promise<ApiKeyCreated> {
		return this._post(`/admin/api-keys/${this.segment(id)}/rotate`, { body: undefined });
	}

	revokeApiKey(id: string): Promise<void> {
		return this._delete<void>(`/admin/api-keys/${this.segment(id)}`);
	}
}
