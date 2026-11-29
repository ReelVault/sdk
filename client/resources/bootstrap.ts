import type { BootstrapResponse } from "@sdk/common";
import { BaseResource } from "../core/base-resource";

export class BootstrapClient extends BaseResource {
	/** Public: the initial server state for the web app. Needs no session. */
	get(): Promise<BootstrapResponse> {
		return this._get("/bootstrap");
	}
}
