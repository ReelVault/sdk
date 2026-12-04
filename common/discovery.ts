import { t } from "elysia";

/** The text a client sends to the discovery port. A server answers only this exact text and ignores anything else. */
export const SERVER_DISCOVERY_PROBE = "REELVAULT_DISCOVER_V1";

/** Default UDP port of the discovery listener (the `discovery.port` setting). */
export const SERVER_DISCOVERY_DEFAULT_PORT = 7878;

/**
 * A server's answer to the discovery probe: enough to list it and to check its version. It carries no user,
 * library or token data.
 */
export const ServerDiscoveryReplySchema = t.Object({
	name: t.String({ minLength: 1 }),
	id: t.String({ minLength: 1 }),
	/** Base URL the server answers on, such as `http://192.168.1.20:3030`. */
	address: t.String({ minLength: 1 }),
	version: t.String({ minLength: 1 }),
	apiContractVersion: t.String({ minLength: 1 }),
});

export type ServerDiscoveryReply = typeof ServerDiscoveryReplySchema.static;
