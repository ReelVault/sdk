import { ActionDecisionSchema } from "./contract/actions";
import { t } from "./schema-t";

/**
 * Admin-facing operation kernel contracts. These are in-memory counters kept
 * since the server booted, never persisted history.
 *
 * Literal unions stay tuples so Elysia can derive a response type from them.
 * The id/phase types are derived from these schemas; the plugin operation
 * catalog is checked against them on the plugin side.
 */

export const PluginOperationIdSchema = t.Union([t.Literal("search.query"), t.Literal("recommendations.rank"), t.Literal("trending.rank")], {
	$id: "PluginOperationId",
});

/** Canonical phase vocabulary, in declaration order. The schema below and the plugin operation catalog (`plugin/operations.ts`) both derive from this one list. */
export const PLUGIN_OPERATION_PHASE_LIST = ["before", "around", "after"] as const;

export const PluginOperationPhaseSchema = t.Union(
	PLUGIN_OPERATION_PHASE_LIST.map((phase) => t.Literal(phase)),
	{
		$id: "PluginOperationPhase",
	},
);

export type PluginOperationId = typeof PluginOperationIdSchema.static;

export type PluginOperationPhase = typeof PluginOperationPhaseSchema.static;

type Assert<T extends true> = T;
type CoversOperationIds = Assert<PluginOperationId extends typeof PluginOperationIdSchema.static ? true : false>;
type CoversPhases = Assert<PluginOperationPhase extends typeof PluginOperationPhaseSchema.static ? true : false>;
export type OperationSchemaCoverage = [CoversOperationIds, CoversPhases];

export const PluginOperationCircuitStateSchema = t.Union([t.Literal("closed"), t.Literal("open"), t.Literal("half-open")], {
	$id: "PluginOperationCircuitState",
});

export type PluginOperationCircuitState = typeof PluginOperationCircuitStateSchema.static;

/** One plugin/operation/phase failure-isolation snapshot. */
export const PluginOperationStatsEntrySchema = t.Object(
	{
		pluginId: t.String({ minLength: 1, maxLength: 128 }),
		operation: PluginOperationIdSchema,
		phase: PluginOperationPhaseSchema,
		failures: t.Integer({ minimum: 0 }),
		lastFailureAtMs: t.Union([t.Integer({ minimum: 0 }), t.Null()]),
		circuitState: PluginOperationCircuitStateSchema,
		skipped: t.Integer({ minimum: 0 }),
	},
	{ $id: "PluginOperationStatsEntry" },
);

export type PluginOperationStatsEntry = typeof PluginOperationStatsEntrySchema.static;
export const PluginOperationStatsViewActionsSchema = t.Object(
	{
		reset: ActionDecisionSchema,
	},
	{ $id: "PluginOperationStatsViewActions" },
);

export type PluginOperationStatsViewActions = typeof PluginOperationStatsViewActionsSchema.static;

/** The stats response carries the server-owned reset decision; the client never decides policy. */
export const PluginOperationStatsViewSchema = t.Object(
	{
		stats: t.Array(PluginOperationStatsEntrySchema),
		actions: PluginOperationStatsViewActionsSchema,
	},
	{ $id: "PluginOperationStatsView" },
);

export type PluginOperationStatsView = typeof PluginOperationStatsViewSchema.static;

/** Optional `pluginId` narrows the snapshot to one plugin; omitted means all tracked plugins. */
export const PluginOperationStatsQuerySchema = t.Object(
	{
		pluginId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
	},
	{ $id: "PluginOperationStatsQuery" },
);

export type PluginOperationStatsQuery = typeof PluginOperationStatsQuerySchema.static;

/** Omitting `operation` resets every circuit of the plugin. */
export const ResetPluginOperationBodySchema = t.Object(
	{
		operation: t.Optional(PluginOperationIdSchema),
	},
	{ $id: "ResetPluginOperationBody" },
);

export type ResetPluginOperationBody = typeof ResetPluginOperationBodySchema.static;
