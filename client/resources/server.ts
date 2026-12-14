import type { ServerCapabilities } from "@sdk/common/capabilities";
import type { ServerInfo } from "@sdk/common/contract/actions";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

/** Values `GET /server` can add to its frozen core. */
export type ServerInclude = "capabilities";

export interface GetServerOptions {
	include?: readonly ServerInclude[];
}

export class ServerClient extends BaseResource {
	/** Public: version, contract version, minimum web version and health. Needs no session. */
	get(options: GetServerOptions = {}, requestOptions?: RequestOptions): Promise<ServerInfo> {
		return this._get("/server", {
			query: options.include?.length ? { include: options.include.join(",") } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Public: which optional server features are switched on. */
	getCapabilities(requestOptions?: RequestOptions): Promise<ServerCapabilities> {
		return this._get("/server/capabilities", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
