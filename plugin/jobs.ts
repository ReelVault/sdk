import type { Logger } from "../common/logger";
import { PLUGIN_MAX_JOB_RETRY_DELAY_MS } from "../common/plugin-runtime-limits";
import type { TaskTrigger } from "../common/scheduled-tasks";

/** Every job backoff type the host accepts, in declaration order. The server and the test host validate against this one list. */
export const PLUGIN_BACKOFF_TYPES = ["fixed", "exponential"] as const;

export type BackoffType = (typeof PLUGIN_BACKOFF_TYPES)[number];

export const PLUGIN_BACKOFF_TYPE_SET: ReadonlySet<string> = new Set(PLUGIN_BACKOFF_TYPES);

/** One job backoff declaration: the strategy and its base delay in milliseconds. */
export interface PluginJobBackoff {
	type: BackoffType;
	delayMs: number;
}

/**
 * The wait before the next run after attempt `attempts` (1-based) failed: a
 * fixed backoff always waits `backoffDelayMs`, an exponential one waits
 * `backoffDelayMs * 2 ** (attempts - 1)`. Both stop at
 * {@link PLUGIN_MAX_JOB_RETRY_DELAY_MS}; there is no jitter. This is the
 * server worker's retry-delay rule, shared so the test host records the same
 * delays the server would wait.
 */
export function computePluginJobRetryDelay(options: { attempts: number; backoffType: BackoffType; backoffDelayMs: number }): number {
	if (options.backoffType === "fixed") return Math.min(options.backoffDelayMs, PLUGIN_MAX_JOB_RETRY_DELAY_MS);

	return Math.min(options.backoffDelayMs * 2 ** Math.max(0, options.attempts - 1), PLUGIN_MAX_JOB_RETRY_DELAY_MS);
}

export interface PluginJobContext<TData = unknown> {
	taskId: string;
	/** The job's legacy name when one was supplied, otherwise the server-assigned name. */
	name: string;
	data: TData;
	attempt: number;
	signal: AbortSignal;
	logger: Logger;
	operationId?: string | undefined;
	/** Reports the job's progress percent; hosts always set it. */
	updateProgress: (percent: number) => Promise<void>;
}

export interface PluginJobOptions {
	attempts?: number | undefined;
	backoff?: PluginJobBackoff | undefined;
	removeOnComplete?: boolean | number | undefined;
	removeOnFail?: boolean | number | undefined;
	concurrency?: number | undefined;
	timeoutMs?: number | undefined;
}

export interface PluginEnqueueOptions {
	operationId?: string | undefined;
	dedupeKey?: string | undefined;
	reference?: { type: string; id: string } | undefined;
	priority?: number | undefined;
	delayMs?: number | undefined;
	attempts?: number | undefined;
	backoff?: PluginJobBackoff | undefined;
}

export interface PluginJobBatchItem<TData = unknown> {
	data: TData;
	options?: PluginEnqueueOptions | undefined;
}

export interface PluginJobBatchOptions {
	operationId?: string | undefined;
	reference?: { type: string; id: string } | undefined;
}

export interface PluginJobHandle {
	id: string;
	name: string;
	operationId?: string | undefined;
}

/**
 * Server-owned identity and enqueue helpers returned by
 * `host.jobs.register(...)`. The server assigns `id` and every trigger id, so
 * plugins never invent worker or trigger identifiers.
 */
export interface PluginJobRegistration<TData = unknown> {
	/** Server-owned worker id; unique across the plugin's jobs and scheduled tasks. */
	readonly id: string;
	/** The job's legacy name when supplied, otherwise the server-assigned name. */
	readonly name: string;
	/** Server-owned ids of this job's triggers, in declaration order. */
	readonly triggerIds: readonly string[];
	/** Enqueue one run of this job. */
	enqueue(data: TData, options?: PluginEnqueueOptions): Promise<PluginJobHandle>;
	/** Enqueue a batch of runs of this job under one operation. */
	enqueueMany(items: ReadonlyArray<PluginJobBatchItem<TData>>, commonOptions?: PluginJobBatchOptions): Promise<PluginJobHandle[]>;
}

export interface PluginJobSchedule<TData = unknown> {
	/** Legacy 5-field cron expression; triggers are the preferred schedule form. */
	cron?: string | undefined;
	/** Default data passed to scheduled runs. */
	data?: TData | undefined;
	/** Triggers that run this job; missing trigger ids are assigned by the server. */
	triggers?: readonly TaskTrigger[] | undefined;
	/** Legacy alias for `triggers` on existing job definitions; prefer top-level `triggers`. */
	defaultTriggers?: TaskTrigger[] | undefined;
}

export interface PluginJobDefinition<TData = unknown, TResult = unknown> {
	/**
	 * Optional legacy/stable name still addressable by `host.jobs.enqueue(name, …)`.
	 * Omit it and the server generates the job identity.
	 */
	name?: string | undefined;
	/** Human-readable title shown in the admin worker list. */
	title?: string | undefined;
	description?: string | undefined;
	/**
	 * Runs the job. The returned value is stored as the job's serialized result
	 * (visible in the admin job history); it is not interpreted as an operation id.
	 */
	handler(job: PluginJobContext<TData>): Promise<TResult> | TResult;
	options?: PluginJobOptions | undefined;
	/** Schedule options; triggers may also be supplied at the top level. */
	schedule?: PluginJobSchedule<TData> | undefined;
	/**
	 * Triggers that run this job automatically; missing trigger ids are assigned
	 * by the server. Takes precedence over `schedule.triggers` and
	 * `schedule.defaultTriggers`.
	 */
	triggers?: readonly TaskTrigger[] | undefined;
}

/**
 * Legacy scheduled task definition (1.6/1.7 API), adapted to a job by
 * `host.tasks.register(...)`. Prefer `host.jobs.register(...)` with `triggers`
 * for new plugins.
 */
export interface PluginScheduledTaskDefinition {
	/** Optional legacy task id; omit it and the server assigns the job id. */
	id?: string | undefined;
	/** Optional display name; kept for existing plugins and no longer required to schedule. */
	name?: string | undefined;
	/** Optional description; kept for existing plugins. */
	description?: string | undefined;
	defaultTriggers?: TaskTrigger[] | undefined;
	/**
	 * Runs the task. The returned value is stored as the job's serialized result;
	 * it is not an operation id.
	 */
	run: () => unknown;
}
