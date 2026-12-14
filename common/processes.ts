import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/**
 * Live view of every child process the server has spawned (ffmpeg streaming and
 * background jobs, ffprobe probes, capability diagnostics). Feeds the admin
 * "background processes" panel — it is a point-in-time snapshot, not history.
 */
export const AdminProcessPurposeSchema = t.Union(
	[t.Literal("streaming"), t.Literal("background"), t.Literal("probe"), t.Literal("diagnostic")],
	{ $id: "AdminProcessPurpose" },
);

export type AdminProcessPurpose = typeof AdminProcessPurposeSchema.static;

export const AdminProcessSnapshotSchema = t.Object(
	{
		pid: t.Nullable(t.Integer({ minimum: 1 })),
		purpose: AdminProcessPurposeSchema,
		label: t.Nullable(t.String()),
		startedAt: WireTimestamp,
		runtimeMs: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminProcessSnapshot" },
);
export const AdminProcessesResponseCountsSchema = t.Object(
	{
		streaming: t.Integer({ minimum: 0 }),
		background: t.Integer({ minimum: 0 }),
		probe: t.Integer({ minimum: 0 }),
		diagnostic: t.Integer({ minimum: 0 }),
		total: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminProcessesResponseCounts" },
);

export type AdminProcessesResponseCounts = typeof AdminProcessesResponseCountsSchema.static;

export const AdminProcessesResponseSchema = t.Object(
	{
		counts: AdminProcessesResponseCountsSchema,
		processes: t.Array(AdminProcessSnapshotSchema),
	},
	{ $id: "AdminProcessesResponse" },
);

export type AdminProcessesResponse = typeof AdminProcessesResponseSchema.static;
