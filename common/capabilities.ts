import { t } from "./schema-t";

/**
 * Server features a client can check before offering them. Every flag is
 * always answered; a client reads `false` as off. Which contract a server
 * speaks is decided by `apiContractVersion`, never by a missing flag.
 */
export const ServerCapabilitiesSchema = t.Object(
	{
		trickplay: t.Boolean(),
		downloads: t.Boolean(),
		cast: t.Boolean(),
		discovery: t.Boolean(),
	},
	{ $id: "ServerCapabilities" },
);

export type ServerCapabilities = typeof ServerCapabilitiesSchema.static;
