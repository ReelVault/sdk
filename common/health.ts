import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const SubsystemStatusSchema = t.Object(
	{
		name: t.String(),
		status: t.Union([t.Literal("healthy"), t.Literal("degraded"), t.Literal("unavailable")]),
		message: t.Optional(t.String()),
	},
	{ $id: "SubsystemStatus" },
);

export type SubsystemStatus = typeof SubsystemStatusSchema.static;

export const HealthResponseSchema = t.Object(
	{
		status: t.Union([t.Literal("ok"), t.Literal("degraded")]),
		timestamp: WireTimestamp,
		uptime: t.Number(),
		environment: t.String(),
		subsystems: t.Array(SubsystemStatusSchema),
		apiContractVersion: t.Optional(
			t.String({
				description:
					"The oldest API contract the server still answers. A client built for this contract or a newer one works against the server; the newest contract is `apiContractVersion` of `GET /server`.",
			}),
		),
	},
	{ $id: "HealthResponse" },
);

export type HealthStatus = typeof HealthResponseSchema.static;

/** Liveness: the process is up and serving HTTP. No dependency is probed, so it never flaps. */
export const HealthLiveResponseSchema = t.Object(
	{
		status: t.Literal("ok"),
		uptime: t.Number(),
	},
	{ $id: "HealthLiveResponse" },
);

export type HealthLive = typeof HealthLiveResponseSchema.static;
