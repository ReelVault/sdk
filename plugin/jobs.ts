import type { Logger } from "../common/logger";
import type { TaskTrigger } from "../common/scheduled-tasks";

export type BackoffType = "fixed" | "exponential";

export interface PluginJobContext<TData = unknown> {
	taskId: string;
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
	backoff?: { type: BackoffType; delayMs: number } | undefined;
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
	backoff?: { type: BackoffType; delayMs: number } | undefined;
}

export interface PluginJobHandle {
	id: string;
	name: string;
	operationId?: string | undefined;
}

export interface PluginScheduledTaskDefinition {
	id: string;
	name: string;
	description: string;
	defaultTriggers?: TaskTrigger[] | undefined;
	run: () => Promise<string | undefined>;
}

export interface PluginJobDefinition<TData = unknown, TResult = unknown> {
	name: string;
	title?: string | undefined;
	description?: string | undefined;
	handler(job: PluginJobContext<TData>): Promise<TResult> | TResult;
	options?: PluginJobOptions | undefined;
	schedule?: { cron?: string; data?: TData; defaultTriggers?: TaskTrigger[] } | undefined;
}
