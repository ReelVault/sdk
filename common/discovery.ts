import { t } from "elysia/type-system";

/** The text a client sends to the discovery port. A server answers only this exact text and ignores anything else. */
export const SERVER_DISCOVERY_PROBE = "REELVAULT_DISCOVER_V1";

/** Default UDP port of the discovery listener (the `discovery.port` setting). */
export const SERVER_DISCOVERY_DEFAULT_PORT = 7878;

/**
 * A server's answer to the discovery probe: the identity and address a client needs to list and reach it. Older
 * servers also announce `name`, `version` and `apiContractVersion`; a client accepts a reply without them. It carries
 * no user, library or token data.
 */
export const ServerDiscoveryReplySchema = t.Object(
	{
		id: t.String({ minLength: 1 }),
		/** Base URL the server answers on, such as `http://192.168.1.20:3030`. */
		address: t.String({ minLength: 1 }),
		/** Display name, sent by older servers. */
		name: t.Optional(t.String({ minLength: 1 })),
		/** Server version, sent by older servers. */
		version: t.Optional(t.String({ minLength: 1 })),
		/** API contract version, sent by older servers. */
		apiContractVersion: t.Optional(t.String({ minLength: 1 })),
	},
	{ $id: "ServerDiscoveryReply" },
);

export type ServerDiscoveryReply = typeof ServerDiscoveryReplySchema.static;
