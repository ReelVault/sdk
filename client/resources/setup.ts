import type { RegisterResponse, SetupAdminRequest } from "@sdk/common/auth";
import type { SetupState } from "@sdk/common/contract/actions";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class SetupClient extends BaseResource {
	get(requestOptions?: RequestOptions): Promise<SetupState> {
		return this._get("/setup", { requestOptions });
	}

	createAdmin(body: SetupAdminRequest, setupToken?: string, requestOptions?: RequestOptions): Promise<RegisterResponse> {
		return this._post("/setup", {
			body,
			headers: setupToken ? { "x-setup-token": setupToken } : undefined,
			requestOptions,
		});
	}
}
