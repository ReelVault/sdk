import { t } from "elysia/type-system";

/**
 * Optional server features a client can check before offering them. `cast` and `discovery` arrived in 1.5.0:
 * a server that does not send them is still valid, and a client reads a missing flag as off.
 */
export const ServerCapabilitiesSchema = t.Object(
	{
		trickplay: t.Boolean(),
		downloads: t.Boolean(),
		cast: t.Optional(t.Boolean()),
		discovery: t.Optional(t.Boolean()),
	},
	{ $id: "ServerCapabilities" },
);

export type ServerCapabilities = typeof ServerCapabilitiesSchema.static;
