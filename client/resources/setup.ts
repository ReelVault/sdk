import type { RegisterResponse, SetupAdminRequest } from "@sdk/common/auth";
import type { SetupState } from "@sdk/common/contract/actions";

import { BaseResource } from "../core/base-resource";

export class SetupClient extends BaseResource {
	get(): Promise<SetupState> {
		return this._get("/setup");
	}

	createAdmin(body: SetupAdminRequest, setupToken?: string): Promise<RegisterResponse> {
		return this._post("/setup", {
			body,
			headers: setupToken ? { "x-setup-token": setupToken } : undefined,
		});
	}
}
