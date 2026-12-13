import type { ServerCapabilities } from "@sdk/common/capabilities";
import type { ServerInfo } from "@sdk/common/contract/actions";
import { BaseResource } from "../core/base-resource";

/** Values `GET /server` can add to its frozen core. */
export type ServerInclude = "capabilities";

export interface GetServerOptions {
	include?: readonly ServerInclude[];
}

export class ServerClient extends BaseResource {
	/** Public: version, contract version, minimum web version and health. Needs no session. */
	get(options: GetServerOptions = {}): Promise<ServerInfo> {
		return this._get("/server", { query: options.include?.length ? { include: options.include.join(",") } : undefined });
	}

	/** Public: which optional server features are switched on. */
	capabilities(): Promise<ServerCapabilities> {
		return this._get("/server/capabilities");
	}
}
