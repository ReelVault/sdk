import { ScanPhaseSchema } from "./library-scan";
import type { Logger } from "./logger";
import { PaginationMetaSchema } from "./pagination";
import { TaskLastExecutionSchema, type TaskTrigger, TaskTriggerSchema } from "./scheduled-tasks";
import { t } from "./schema-t";

export const WorkerJobStateSchema = t.Union(
	[t.Literal("pending"), t.Literal("running"), t.Literal("completed"), t.Literal("failed"), t.Literal("cancelled")],
	{ $id: "WorkerJobState" },
);

/** Safe, translatable description of a terminal worker failure attached to a failed job. */
export const WorkerFailureDetailsSchema = t.Object(
	{
		/** Stable machine code (a DomainError code when one was thrown). */
		code: t.String(),
		/** Interpolation values for the code's translation, scrubbed of paths and secrets. */
		params: t.Record(t.String(), t.Union([t.String(), t.Number(), t.Boolean(), t.Null()])),
		jobType: t.String(),
		jobId: t.String(),
		attempts: t.Integer({ minimum: 0 }),
		/** Stable translation key an admin UI can resolve instead of showing a raw stack or message. */
		labelKey: t.String(),
	},
	{ $id: "WorkerFailureDetails" },
);

export type WorkerFailureDetails = typeof WorkerFailureDetailsSchema.static;

export const WorkerJobSchema = t.Object(
	{
		id: t.String(),
		workerId: t.String(),
		operationId: t.Optional(t.String()),
		dependsOnTaskIds: t.Array(t.String()),
		status: WorkerJobStateSchema,
		priority: t.Integer(),
		attempts: t.Integer({ minimum: 0 }),
		maxAttempts: t.Integer({ minimum: 1 }),
		dedupeKey: t.Optional(t.String()),
		referenceType: t.Optional(t.String()),
		referenceId: t.Optional(t.String()),
		runnerId: t.Optional(t.String()),
		progressPercent: t.Optional(t.Nullable(t.Integer({ minimum: 0, maximum: 100 }))),
		result: t.Optional(t.Unknown()),
		/** Safe failure details of a failed job, narrowed by the server from the stored result. */
		failure: t.Optional(WorkerFailureDetailsSchema),
		error: t.Optional(t.String()),
		runAt: t.String({ format: "date-time" }),
		startedAt: t.Optional(t.String({ format: "date-time" })),
		completedAt: t.Optional(t.String({ format: "date-time" })),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "WorkerJob" },
);

export type WorkerJob = typeof WorkerJobSchema.static;

export const WorkerOperationItemsSummarySchema = t.Object(
	{
		total: t.Integer({ minimum: 0 }),
		pending: t.Integer({ minimum: 0 }),
		running: t.Integer({ minimum: 0 }),
		completed: t.Integer({ minimum: 0 }),
		failed: t.Integer({ minimum: 0 }),
		cancelled: t.Integer({ minimum: 0 }),
	},
	{ $id: "WorkerOperationItemsSummary" },
);

export const WorkerOperationJobsResponseSchema = t.Object(
	{
		data: t.Array(WorkerJobSchema),
		summary: WorkerOperationItemsSummarySchema,
		...PaginationMetaSchema.properties,
	},
	{ $id: "WorkerOperationJobsResponse" },
);

export type WorkerOperationJobsResponse = typeof WorkerOperationJobsResponseSchema.static;

export const WorkerOperationStatusSchema = t.Union(
	[t.Literal("pending"), t.Literal("running"), t.Literal("completed"), t.Literal("failed"), t.Literal("cancelled")],
	{ $id: "WorkerOperationStatus" },
);

export type WorkerOperationStatus = typeof WorkerOperationStatusSchema.static;

/**
 * Admin worker-operations list status filter — `active` additionally matches
 * pending/running operations; the per-operation job list keeps the narrower
 * `WorkerJobStateSchema` union.
 */
export const WorkerStatusFilterSchema = t.Union(
	[t.Literal("pending"), t.Literal("running"), t.Literal("completed"), t.Literal("failed"), t.Literal("cancelled"), t.Literal("active")],
	{ $id: "WorkerStatusFilter" },
);

export const WorkerOperationSchema = t.Object(
	{
		id: t.String(),
		type: t.String(),
		status: WorkerOperationStatusSchema,
		cancelRequested: t.Boolean(),
		referenceType: t.Optional(t.String()),
		referenceId: t.Optional(t.String()),
		totalItems: t.Integer({ minimum: 0 }),
		pendingItems: t.Integer({ minimum: 0 }),
		runningItems: t.Integer({ minimum: 0 }),
		completedItems: t.Integer({ minimum: 0 }),
		failedItems: t.Integer({ minimum: 0 }),
		cancelledItems: t.Integer({ minimum: 0 }),
		progressPercent: t.Nullable(t.Number({ minimum: 0, maximum: 100 })),
		etaMs: t.Nullable(t.Integer({ minimum: 0 })),
		/** Library-scan phase of this operation; older servers omit it. */
		scanPhase: t.Optional(t.Union([ScanPhaseSchema, t.Null()])),
		totalFiles: t.Optional(t.Integer({ minimum: 0 })),
		analyzedFiles: t.Optional(t.Integer({ minimum: 0 })),
		changedFiles: t.Optional(t.Integer({ minimum: 0 })),
		skippedFiles: t.Optional(t.Integer({ minimum: 0 })),
		failedFiles: t.Optional(t.Integer({ minimum: 0 })),
		error: t.Optional(t.String()),
		startedAt: t.Optional(t.String({ format: "date-time" })),
		completedAt: t.Optional(t.String({ format: "date-time" })),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "WorkerOperation" },
);

export type WorkerOperation = typeof WorkerOperationSchema.static;

export const OperationQueuedResponseSchema = t.Object(
	{
		success: t.Literal(true),
		operationId: t.String(),
		status: t.Literal("pending"),
	},
	{ $id: "OperationQueuedResponse" },
);

export type OperationQueuedResponse = typeof OperationQueuedResponseSchema.static;

export const WorkerQueueStatsSchema = t.Object(
	{
		workerId: t.String(),
		/** Effective concurrency; `0` means hardware-derived auto sizing. */
		concurrency: t.Integer({ minimum: 0 }),
		timeoutMs: t.Integer({ minimum: 1 }),
		waiting: t.Integer({ minimum: 0 }),
		active: t.Integer({ minimum: 0 }),
		completed: t.Integer({ minimum: 0 }),
		failed: t.Integer({ minimum: 0 }),
	},
	{ $id: "WorkerQueueStats" },
);

export type WorkerQueueStats = typeof WorkerQueueStatsSchema.static;

/** Single source of truth for the category literals — reused by summaries and admin routes. */
export const WorkerCategorySchema = t.Union(
	[
		t.Literal("library"),
		t.Literal("media"),
		t.Literal("stream"),
		t.Literal("sync"),
		t.Literal("system"),
		t.Literal("plugins"),
		t.Literal("application"),
		t.Literal("database_optimization"),
		t.Literal("file_cleanup"),
	],
	{ $id: "WorkerCategory" },
);
export const WorkerCategoryRunResponseStartedItemSchema = t.Object(
	{ workerId: t.String(), jobId: t.String() },
	{ $id: "WorkerCategoryRunResponseStartedItem" },
);

export type WorkerCategoryRunResponseStartedItem = typeof WorkerCategoryRunResponseStartedItemSchema.static;

export const WorkerCategoryRunResponseSkippedItemSchema = t.Object(
	{ workerId: t.String(), reason: t.String() },
	{ $id: "WorkerCategoryRunResponseSkippedItem" },
);

export type WorkerCategoryRunResponseSkippedItem = typeof WorkerCategoryRunResponseSkippedItemSchema.static;

export const WorkerCategoryRunResponseSchema = t.Object(
	{
		success: t.Literal(true),
		started: t.Array(WorkerCategoryRunResponseStartedItemSchema),
		skipped: t.Array(WorkerCategoryRunResponseSkippedItemSchema),
	},
	{ $id: "WorkerCategoryRunResponse" },
);

export type WorkerCategoryRunResponse = typeof WorkerCategoryRunResponseSchema.static;

export const WorkerSummarySchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		description: t.Optional(t.String()),
		category: WorkerCategorySchema,
		/** Effective concurrency; `0` means hardware-derived auto sizing. */
		concurrency: t.Integer({ minimum: 0 }),
		timeoutMs: t.Integer({ minimum: 1 }),
		stats: WorkerQueueStatsSchema,
		triggers: t.Array(TaskTriggerSchema),
		/** False while the scheduled runs are paused; manual runs still work. */
		scheduleEnabled: t.Boolean(),
		/** Next scheduled run; absent while none is armed or the schedule is paused. */
		nextRunAt: t.Optional(t.String({ format: "date-time" })),
		lastExecution: t.Optional(TaskLastExecutionSchema),
	},
	{ $id: "WorkerSummary" },
);

export type WorkerSummary = typeof WorkerSummarySchema.static;

/** `PATCH /admin/workers/:workerId` — the schedule fields to change; at least one is required. */
export const UpdateWorkerBodySchema = t.Object(
	{
		enabled: t.Optional(t.Boolean({ description: "Pause (false) or resume (true) the worker's scheduled runs." })),
		triggers: t.Optional(t.Array(TaskTriggerSchema, { description: "Replace the worker's triggers." })),
	},
	{ $id: "UpdateWorkerBody", minProperties: 1 },
);

export type UpdateWorkerBody = typeof UpdateWorkerBodySchema.static;

/** The schedule state a `PATCH /admin/workers/:workerId` left behind; `triggers` is present when they were changed. */
export const UpdateWorkerResultSchema = t.Object(
	{
		workerId: t.String(),
		enabled: t.Boolean(),
		nextRunAt: t.Nullable(t.String({ format: "date-time" })),
		triggers: t.Optional(t.Array(TaskTriggerSchema)),
	},
	{ $id: "UpdateWorkerResult" },
);

export type UpdateWorkerResult = typeof UpdateWorkerResultSchema.static;

export const WorkerScheduleStateSchema = t.Object(
	{
		workerId: t.String(),
		enabled: t.Boolean(),
		nextRunAt: t.Nullable(t.String({ format: "date-time" })),
	},
	{ $id: "WorkerScheduleState" },
);

export type WorkerScheduleState = typeof WorkerScheduleStateSchema.static;

export const WorkerRetryResponseSchema = t.Object(
	{
		success: t.Literal(true),
		jobId: t.String(),
	},
	{ $id: "WorkerRetryResponse" },
);

export type WorkerRetryResponse = typeof WorkerRetryResponseSchema.static;

export const WorkerWatchdogStateSchema = t.Object(
	{
		running: t.Boolean(),
		consecutiveFailures: t.Integer({ minimum: 0 }),
		restarts: t.Integer({ minimum: 0 }),
		elapsedSinceLastPollMs: t.Integer(),
		lastPollAt: t.String({ format: "date-time" }),
		/** Orphaned running jobs this process requeued since it started. */
		recoveredJobs: t.Integer({ minimum: 0 }),
		lastRecoveredAt: t.Optional(t.String({ format: "date-time" })),
	},
	{ $id: "WorkerWatchdogState" },
);

export type WorkerWatchdogState = typeof WorkerWatchdogStateSchema.static;

export type WorkerBackoffType = "fixed" | "exponential";

export interface WorkerHandlerContext<TData = unknown> {
	taskId: string;
	workerId: string;
	operationId?: string | undefined;
	data: TData;
	attempt: number;
	signal: AbortSignal;
	logger: Logger;
	updateProgress?: ((percent: number) => Promise<void>) | undefined;
	/**
	 * Re-arms the execution timeout to fire `additionalMs` from now. Long scans
	 * call this after discovering their true workload (or per processed batch),
	 * turning the fixed definition timeout into a stall guard.
	 */
	extendTimeout?: ((additionalMs: number) => void) | undefined;
}

export type WorkerCategory =
	| "library"
	| "media"
	| "stream"
	| "sync"
	| "system"
	| "plugins"
	| "application"
	| "database_optimization"
	| "file_cleanup";

export interface WorkerDefinition<TData = unknown, TResult = unknown> {
	id: string;
	name?: string | undefined;
	description?: string | undefined;
	category?: WorkerCategory | undefined;
	concurrency?: number | undefined;
	timeoutMs?: number | undefined;
	attempts?: number | undefined;
	/** Queue priority used when an enqueued item does not set its own (lower runs first). */
	defaultPriority?: number | undefined;
	backoff?: { type: WorkerBackoffType; delayMs: number } | undefined;
	removeOnComplete?: boolean | number | undefined;
	removeOnFail?: boolean | number | undefined;
	defaultTriggers?: TaskTrigger[] | undefined;
	handler(context: WorkerHandlerContext<TData>): Promise<TResult> | TResult;
	schedule?: { cron: string; data?: TData | undefined; operationId?: string | undefined } | undefined;
}

export interface AddWorkerItemOptions {
	operationId?: string | undefined;
	dependsOnTaskIds?: string[] | undefined;
	dependsOnJobId?: string | undefined;
	dedupeKey?: string | undefined;
	reference?: { type: string; id: string } | undefined;
	priority?: number | undefined;
	delayMs?: number | undefined;
	attempts?: number | undefined;
	backoff?: { type: WorkerBackoffType; delayMs: number } | undefined;
}

export const PurgeWorkerHistoryOptionsSchema = t.Object(
	{
		status: t.Optional(t.Union([t.Literal("all_terminal"), t.Literal("completed"), t.Literal("failed"), t.Literal("cancelled")])),
		olderThanDays: t.Optional(t.Integer({ minimum: 0 })),
		/** Counts what the purge would delete and removes nothing. */
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "PurgeWorkerHistoryOptions" },
);

export type PurgeWorkerHistoryOptions = typeof PurgeWorkerHistoryOptionsSchema.static;

/** With `dryRun` the counts are what a purge would delete; nothing was removed. */
export const PurgeWorkerHistoryResponseSchema = t.Object(
	{
		success: t.Literal(true),
		dryRun: t.Boolean(),
		deletedJobsCount: t.Integer({ minimum: 0 }),
		deletedOperationsCount: t.Integer({ minimum: 0 }),
	},
	{ $id: "PurgeWorkerHistoryResponse" },
);

export type PurgeWorkerHistoryResponse = typeof PurgeWorkerHistoryResponseSchema.static;
