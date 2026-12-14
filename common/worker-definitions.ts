import type { Logger } from "./logger";
import type { TaskTrigger } from "./scheduled-tasks";

export type WorkerBackoffType = "fixed" | "exponential";

export interface WorkerHandlerContext<TData = unknown> {
	taskId: string;
	workerId: string;
	operationId?: string | undefined;
	data: TData;
	attempt: number;
	signal: AbortSignal;
	logger: Logger;
	/** Reports the job's progress percent; hosts always set it. */
	updateProgress: (percent: number) => Promise<void>;
	/**
	 * Re-arms the execution timeout to fire `additionalMs` from now. Long scans
	 * call this after discovering their true workload (or per processed batch),
	 * turning the fixed definition timeout into a stall guard. Hosts always set it.
	 */
	extendTimeout: (additionalMs: number) => void;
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
