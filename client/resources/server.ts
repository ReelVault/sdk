import type { ServerCapabilities } from "@sdk/common/capabilities";
import type { ServerInclude, ServerInfo } from "@sdk/common/contract/actions";

import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

/** Values `GET /server` can add to its frozen core. */
export type { ServerInclude };

export interface GetServerOptions {
	include?: readonly ServerInclude[];
}

export class ServerClient extends BaseResource {
	/** Public: version, contract version, oldest answered contract (`minWebVersion`) and health. Needs no session. */
	get(options: GetServerOptions = {}, requestOptions?: RequestOptions): Promise<ServerInfo> {
		return this._get("/server", {
			query: options.include?.length ? { include: options.include.join(",") } : undefined,
			requestOptions,
		});
	}

	/** Public: which optional server features are switched on. */
	getCapabilities(requestOptions?: RequestOptions): Promise<ServerCapabilities> {
		return this._get("/server/capabilities", {
			requestOptions,
		});
	}
}
