import { t } from "./schema-t";

export const AdminResourceAlertSchema = t.Object(
	{
		type: t.String(),
		code: t.String(),
		params: t.Optional(t.Union([t.Record(t.String(), t.Union([t.String(), t.Number(), t.Boolean(), t.Null()])), t.Undefined()])),
		severity: t.Union([t.Literal("warning"), t.Literal("critical")]),
		metric: t.Optional(t.Number()),
		threshold: t.Optional(t.Number()),
		workerId: t.Optional(t.String()),
		timestamp: t.Union([t.String(), t.Number()]),
	},
	{ $id: "AdminResourceAlert" },
);

export const AdminResourceAggregatesSchema = t.Object(
	{
		avgCpu: t.Number({ minimum: 0 }),
		maxCpu: t.Number({ minimum: 0 }),
		avgMemory: t.Number({ minimum: 0 }),
		maxMemory: t.Number({ minimum: 0 }),
		avgDisk: t.Number({ minimum: 0 }),
		maxDisk: t.Number({ minimum: 0 }),
	},
	{ $id: "AdminResourceAggregates" },
);

export const AdminSystemCpuSchema = t.Object(
	{
		detectedCores: t.Number(),
		configuredMaxCores: t.Number(),
		effectiveCores: t.Number(),
		speedFactor: t.Number(),
		capacity: t.Number(),
		cpuProfile: t.Union([t.Literal("conservative"), t.Literal("balanced"), t.Literal("performance"), t.Literal("custom")]),
		reservedWebCores: t.Number(),
		backgroundBudgetCores: t.Number(),
		ffmpegThreads: t.Number(),
		sharpConcurrency: t.Number(),
		workerPoolMaxConcurrent: t.Number(),
		scannerConcurrency: t.Number(),
		ffprobeConcurrency: t.Number(),
	},
	{ $id: "AdminSystemCpu" },
);

export type AdminSystemCpu = typeof AdminSystemCpuSchema.static;

export const AdminRescueStateSchema = t.Object(
	{
		state: t.Union([t.Literal("healthy"), t.Literal("rescuing")]),
		stateSince: t.Number(),
		reason: t.Optional(t.Union([t.String(), t.Undefined()])),
		lastLagMs: t.Number(),
		lastPressure: t.Union([t.Literal("low"), t.Literal("medium"), t.Literal("high"), t.Literal("critical")]),
		escalations: t.Number(),
	},
	{ $id: "AdminRescueState" },
);

export type AdminRescueState = typeof AdminRescueStateSchema.static;

export const AdminWorkerAllocationSchema = t.Object(
	{
		workerId: t.String(),
		requested: t.Number(),
		allocated: t.Number(),
		throttled: t.Boolean(),
		reason: t.Optional(t.Union([t.String(), t.Undefined()])),
	},
	{ $id: "AdminWorkerAllocation" },
);

export type AdminWorkerAllocation = typeof AdminWorkerAllocationSchema.static;
export const AdminResourcesResponseCurrentCpuSchema = t.Object(
	{
		usedPercent: t.Number({ minimum: 0, maximum: 100 }),
		loadAvg: t.Tuple([t.Number(), t.Number(), t.Number()]),
	},
	{ $id: "AdminResourcesResponseCurrentCpu" },
);

export type AdminResourcesResponseCurrentCpu = typeof AdminResourcesResponseCurrentCpuSchema.static;

export const AdminResourcesResponseCurrentMemorySchema = t.Object(
	{
		usedMb: t.Number({ minimum: 0 }),
		totalMb: t.Number({ minimum: 0 }),
		percent: t.Number({ minimum: 0, maximum: 100 }),
	},
	{ $id: "AdminResourcesResponseCurrentMemory" },
);

export type AdminResourcesResponseCurrentMemory = typeof AdminResourcesResponseCurrentMemorySchema.static;

export const AdminResourcesResponseCurrentDiskSchema = t.Object(
	{
		usedGb: t.Number({ minimum: 0 }),
		totalGb: t.Number({ minimum: 0 }),
		percent: t.Number({ minimum: 0, maximum: 100 }),
	},
	{ $id: "AdminResourcesResponseCurrentDisk" },
);

export type AdminResourcesResponseCurrentDisk = typeof AdminResourcesResponseCurrentDiskSchema.static;

export const AdminResourcesResponseCurrentSchema = t.Object(
	{
		timestamp: t.Number(),
		cpu: AdminResourcesResponseCurrentCpuSchema,
		memory: AdminResourcesResponseCurrentMemorySchema,
		disk: AdminResourcesResponseCurrentDiskSchema,
		pressure: t.Union([t.Literal("low"), t.Literal("medium"), t.Literal("high"), t.Literal("critical")]),
		activeStreams: t.Number({ minimum: 0 }),
		workers: t.Record(t.String(), t.Number()),
	},
	{ $id: "AdminResourcesResponseCurrent" },
);

export type AdminResourcesResponseCurrent = typeof AdminResourcesResponseCurrentSchema.static;

export const AdminResourcesResponseHistoryItemSchema = t.Object(
	{
		id: t.Union([t.String(), t.Integer()]),
		timestamp: t.String(),
		cpu: t.Number(),
		memory: t.Number(),
		disk: t.Number(),
		pressure: t.String(),
		workersJson: t.Optional(t.String()),
	},
	{ $id: "AdminResourcesResponseHistoryItem" },
);

export type AdminResourcesResponseHistoryItem = typeof AdminResourcesResponseHistoryItemSchema.static;

export const AdminResourcesResponseConfigSchema = t.Object(
	{
		monitoringEnabled: t.Boolean(),
		memoryThresholdPercent: t.Number({ minimum: 0, maximum: 100 }),
		diskThresholdPercent: t.Number({ minimum: 0, maximum: 100 }),
		enableDynamicThrottling: t.Boolean(),
	},
	{ $id: "AdminResourcesResponseConfig" },
);

export type AdminResourcesResponseConfig = typeof AdminResourcesResponseConfigSchema.static;

export const AdminResourcesResponseSchema = t.Object(
	{
		current: t.Optional(t.Nullable(AdminResourcesResponseCurrentSchema)),
		history: t.Array(AdminResourcesResponseHistoryItemSchema),
		alerts: t.Array(AdminResourceAlertSchema),
		aggregates: AdminResourceAggregatesSchema,
		config: AdminResourcesResponseConfigSchema,
		systemCpu: t.Optional(AdminSystemCpuSchema),
		rescue: t.Optional(AdminRescueStateSchema),
		workerAllocations: t.Optional(t.Array(AdminWorkerAllocationSchema)),
	},
	{ $id: "AdminResourcesResponse" },
);

export type AdminResourcesResponse = typeof AdminResourcesResponseSchema.static;
