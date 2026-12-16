import {
	PLUGIN_MAX_JOB_ATTEMPTS,
	PLUGIN_MAX_JOB_TIMEOUT_MS,
	PLUGIN_MAX_JOBS,
	PLUGIN_MAX_SCHEDULED_TASKS,
} from "../../common/plugin-runtime-limits";
import type { TaskTrigger } from "../../common/scheduled-tasks";
import type {
	PluginEnqueueOptions,
	PluginJobBackoff,
	PluginJobBatchItem,
	PluginJobBatchOptions,
	PluginJobDefinition,
	PluginJobHandle,
	PluginJobRegistration,
	PluginScheduledTaskDefinition,
} from "../../plugin/jobs";
import { computePluginJobRetryDelay, PLUGIN_BACKOFF_TYPE_SET } from "../../plugin/jobs";
import { validateCronExpression } from "../../plugin/validation";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { asPromise, TEST_PLUGIN_ID } from "../helpers";
import type { EnqueuedPluginJob } from "../types";

function invalidJobOption(option: string, value: unknown): never {
	return fail("validation", "plugin.job_options_invalid", `Plugin '${TEST_PLUGIN_ID}' job enqueue option '${option}' is invalid.`, {
		plugin: TEST_PLUGIN_ID,
		option,
		value: String(value),
	});
}

/** Floors and clamps into `[1, MAX]`; an absent or non-finite value reads as `undefined` (the server's registration clamp). */
function clampAttempts(value: number | undefined): number | undefined {
	if (value === undefined || !Number.isFinite(value)) return undefined;

	return Math.min(PLUGIN_MAX_JOB_ATTEMPTS, Math.max(1, Math.floor(value)));
}

/** Validates one backoff into its normalized (floored, non-negative) form, refusing an unknown type or non-finite delay like the server. */
export function normalizeBackoff(backoff: PluginJobBackoff | undefined): PluginJobBackoff | undefined {
	if (!backoff) return undefined;
	if (!PLUGIN_BACKOFF_TYPE_SET.has(backoff.type)) invalidJobOption("backoff.type", backoff.type);
	if (!Number.isFinite(backoff.delayMs)) invalidJobOption("backoff.delayMs", backoff.delayMs);

	return { type: backoff.type, delayMs: Math.max(0, Math.floor(backoff.delayMs)) };
}

/**
 * The server's enqueue normalization: a non-finite `attempts` refuses with
 * `plugin.job_options_invalid`, a finite one clamps to 1–25, and the backoff
 * is validated. `undefined` options stay `undefined`.
 */
export function normalizeEnqueueOptions(options: PluginEnqueueOptions | undefined): PluginEnqueueOptions | undefined {
	if (!options) return undefined;
	if (options.attempts !== undefined && !Number.isFinite(options.attempts)) invalidJobOption("attempts", options.attempts);
	const backoff = normalizeBackoff(options.backoff);
	const normalized: PluginEnqueueOptions = { ...options };
	const attempts = clampAttempts(options.attempts);
	if (attempts !== undefined) normalized.attempts = attempts;
	if (backoff) normalized.backoff = backoff;

	return normalized;
}

/** The server's registration clamp for a job timeout: finite values floor into `[1, PLUGIN_MAX_JOB_TIMEOUT_MS]`, absent/non-finite stays absent. */
export function normalizeJobTimeout(value: number | undefined): number | undefined {
	if (value === undefined || !Number.isFinite(value)) return undefined;

	return Math.min(PLUGIN_MAX_JOB_TIMEOUT_MS, Math.max(1, Math.floor(value)));
}

/** The server's registration clamp for a job definition's own options: attempts and timeout clamp silently, the backoff still validates. */
function normalizeDefinitionOptions(options: PluginJobDefinition["options"]): PluginJobDefinition["options"] {
	if (!options) return options;
	const backoff = normalizeBackoff(options.backoff);
	const attempts = clampAttempts(options.attempts);
	const timeoutMs = normalizeJobTimeout(options.timeoutMs);
	const { attempts: _attempts, backoff: _backoff, timeoutMs: _timeoutMs, ...rest } = options;

	return {
		...rest,
		...(attempts === undefined ? {} : { attempts }),
		...(backoff === undefined ? {} : { backoff }),
		...(timeoutMs === undefined ? {} : { timeoutMs }),
	};
}

/** The attempt number a driver run reports: floored and clamped to the server's 1–25 retry range; a non-finite attempt refuses. */
export function normalizeRunAttempt(attempt: number | undefined): number {
	if (attempt === undefined) return 1;
	if (!Number.isFinite(attempt)) invalidJobOption("attempt", attempt);

	return clampAttempts(attempt) ?? 1;
}

/** Total runs for a retry simulation: the enqueue rules (refused when non-finite, clamped to 1–25). */
export function normalizeRetryAttempts(attempts: number | undefined): number {
	if (attempts !== undefined && !Number.isFinite(attempts)) invalidJobOption("attempts", attempts);

	return clampAttempts(attempts) ?? 1;
}

/** The delay the server worker would wait after `attempt` (1-based) failed; the test host records it instead of sleeping. */
export function retryDelayMs(backoff: PluginJobBackoff | undefined, attempt: number): number {
	if (!backoff) return 0;

	return computePluginJobRetryDelay({ attempts: attempt, backoffType: backoff.type, backoffDelayMs: backoff.delayMs });
}

/** One active (pending or running) deduped job: the handle a duplicate enqueue returns instead of a second entry. */
export interface ActiveDedupeJob {
	id: string;
	operationId: string;
	/** `JSON.stringify` of the serialized data, so a driver run can release the entry it ran. */
	dataKey: string;
}

export interface PluginJobRegistryState {
	jobs: PluginJobDefinition[];
	tasks: PluginScheduledTaskDefinition[];
	jobCount: number;
	taskCount: number;
	/** Every trigger id the plugin already owns, explicit or generated, across all jobs and tasks (the server's plugin-wide `usedTriggerIds`). */
	usedTriggerIds: Set<string>;
	/**
	 * Active deduped jobs keyed by `${workerId}\0${dedupeKey}` — the test-host twin of the server's
	 * partial unique index on `(worker_id, dedupe_key)` over pending/running rows. An entry lives
	 * from enqueue until a driver run of that job settles (see `releaseActiveDedupeJob`).
	 */
	activeDedupeJobs: Map<string, ActiveDedupeJob>;
}

function dedupeMapKey(workerId: string, dedupeKey: string): string {
	return `${workerId}\u0000${dedupeKey}`;
}

/** The match key for serialized job data (`undefined` data has no JSON text). */
function dedupeDataKey(serialized: unknown): string {
	return serialized === undefined ? "\u0000undefined" : JSON.stringify(serialized);
}

export function jobWorkerId(name: string): string {
	return `${TEST_PLUGIN_ID}:${name}`;
}

export function taskWorkerId(id: string): string {
	return id.startsWith(`${TEST_PLUGIN_ID}:`) ? id : `${TEST_PLUGIN_ID}:${id}`;
}

function hasWorker(state: PluginJobRegistryState, workerId: string): boolean {
	return (
		state.jobs.some((job) => job.name !== undefined && jobWorkerId(job.name) === workerId) ||
		state.tasks.some((task) => task.id !== undefined && taskWorkerId(task.id) === workerId)
	);
}

/** The shared cron check (five fields, each in range), refused with the production code and params. */
function assertCronExpression(expression: string): void {
	const message = validateCronExpression(expression);
	if (message !== null) fail("validation", "worker.cron_invalid", message, { expression });
}

/**
 * Mirrors the server's `normalizeTaskTriggers`: explicit ids are preserved
 * verbatim (duplicates included); a missing or empty id becomes the smallest
 * `trigger-N` in neither the plugin-wide `usedTriggerIds` nor this list's
 * explicit ids — including explicit ids declared later in the list.
 * `addedIds` holds only the ids this call newly claimed, so a registration
 * that fails afterwards can release exactly those.
 */
function nextTriggers(
	triggers: readonly TaskTrigger[] | undefined,
	state: PluginJobRegistryState,
): { triggers: TaskTrigger[]; ids: string[]; addedIds: string[] } {
	const source = triggers ?? [];
	const explicitIds = new Set<string>();
	for (const trigger of source) {
		if (trigger.id !== undefined && trigger.id.length > 0) explicitIds.add(trigger.id);
	}

	const addedIds: string[] = [];
	const claim = (id: string): void => {
		if (!state.usedTriggerIds.has(id)) {
			state.usedTriggerIds.add(id);
			addedIds.push(id);
		}
	};

	let counter = 0;
	const normalized: TaskTrigger[] = [];
	const ids: string[] = [];
	for (const trigger of source) {
		let id = trigger.id;
		if (id === undefined || id.length === 0) {
			do {
				counter += 1;
				id = `trigger-${counter}`;
			} while (state.usedTriggerIds.has(id) || explicitIds.has(id));
		}
		claim(id);
		normalized.push({ ...trigger, id });
		ids.push(id);
	}

	return { triggers: normalized, ids, addedIds };
}

/** Releases the trigger ids a failed registration claimed, keeping ids owned before it ran. */
function releaseTriggerIds(state: PluginJobRegistryState, addedIds: readonly string[]): void {
	for (const id of addedIds) state.usedTriggerIds.delete(id);
}

function nextJobName(state: PluginJobRegistryState): string {
	let name: string;
	do {
		state.jobCount += 1;
		name = `job-${state.jobCount}`;
	} while (hasWorker(state, jobWorkerId(name)));

	return name;
}

function nextTaskId(state: PluginJobRegistryState): string {
	let id: string;
	do {
		state.taskCount += 1;
		id = `task-${state.taskCount}`;
	} while (hasWorker(state, taskWorkerId(id)));

	return id;
}

function normalizeStoredJob<TData, TResult>(
	definition: PluginJobDefinition<TData, TResult>,
	name: string,
	triggers: TaskTrigger[],
): PluginJobDefinition<TData, TResult> {
	const stored: PluginJobDefinition<TData, TResult> = { ...definition, name, options: normalizeDefinitionOptions(definition.options) };
	if (definition.triggers !== undefined) return { ...stored, triggers };

	const schedule = definition.schedule;
	if (schedule === undefined) return stored;
	if (schedule.triggers !== undefined) return { ...stored, schedule: { ...schedule, triggers } };
	if (schedule.defaultTriggers !== undefined) return { ...stored, schedule: { ...schedule, defaultTriggers: triggers } };

	return stored;
}

export function registerJob<TData = unknown, TResult = unknown>(
	state: PluginJobRegistryState,
	enqueuedJobs: EnqueuedPluginJob[],
	requireCapability: (capability: PluginCapabilityName) => void,
	definition: PluginJobDefinition<TData, TResult>,
): Promise<PluginJobRegistration<TData>> {
	requireCapability("jobs");
	if (definition.name !== undefined && (typeof definition.name !== "string" || definition.name.length === 0)) {
		fail("validation", "plugin.job_name_required", "Plugin job name must be non-empty");
	}
	const name = definition.name ?? nextJobName(state);
	// Production refuses a job without a handler function right after the
	// name check, before its schedule is validated.
	if (typeof definition.handler !== "function") {
		fail("validation", "plugin.job_handler_missing", `Plugin '${TEST_PLUGIN_ID}' job '${name}' is missing a valid 'handler' function.`, {
			plugin: TEST_PLUGIN_ID,
			job: name,
		});
	}
	// Production validates the schedule between the name and duplicate checks.
	if (definition.schedule?.cron) assertCronExpression(definition.schedule.cron);
	const workerId = jobWorkerId(name);
	if (hasWorker(state, workerId)) {
		fail("validation", "plugin.job_duplicate", `Plugin job ${name} is registered more than once`, { job: name });
	}
	if (state.jobs.length >= PLUGIN_MAX_JOBS) {
		fail(
			"validation",
			"plugin.registration_limit.jobs",
			`Plugin registration limit of ${PLUGIN_MAX_JOBS} reached (plugin.registration_limit.jobs)`,
			{
				limit: PLUGIN_MAX_JOBS,
			},
		);
	}
	const { triggers, ids, addedIds } = nextTriggers(
		definition.triggers ?? definition.schedule?.triggers ?? definition.schedule?.defaultTriggers,
		state,
	);
	try {
		state.jobs.push(normalizeStoredJob(definition, name, triggers));
	} catch (error) {
		releaseTriggerIds(state, addedIds);
		throw error;
	}

	return Promise.resolve({
		id: workerId,
		name,
		triggerIds: ids,
		enqueue: (data, options) =>
			enqueueJob(state, enqueuedJobs, state.jobs, (capability) => requireCapability(capability), name, data, options),
		enqueueMany: (items, commonOptions) =>
			enqueueManyJobs(state, enqueuedJobs, state.jobs, (capability) => requireCapability(capability), name, items, commonOptions),
	});
}

export function registerScheduledTask(
	state: PluginJobRegistryState,
	requireCapability: (capability: PluginCapabilityName) => void,
	task: PluginScheduledTaskDefinition,
): Promise<void> {
	requireCapability("jobs");
	// Production refuses a non-object task or one without a run function first, before the id/name gate.
	const candidate: unknown = task;
	if (typeof candidate !== "object" || candidate === null || !("run" in candidate) || typeof candidate.run !== "function") {
		fail("validation", "plugin.scheduled_task_invalid", "Plugin scheduled task must have a run function");
	}
	if (task.id !== undefined && (typeof task.id !== "string" || task.id.length === 0)) {
		fail("validation", "plugin.scheduled_task_invalid", "Plugin scheduled task id must be non-empty when provided");
	}
	if (task.name !== undefined && (typeof task.name !== "string" || task.name.length === 0)) {
		fail("validation", "plugin.scheduled_task_invalid", "Plugin scheduled task name must be non-empty when provided");
	}
	const taskId = task.id ?? nextTaskId(state);
	const workerId = taskWorkerId(taskId);
	// Production lets the scope collect duplicates and refuses the second at
	// activation, when the worker registry answers `worker.already_registered`
	// under the namespaced id, wrapped as `plugin.scheduled_task_failed`. The
	// test host registers and activates in one phase, so it refuses here,
	// right after the id/name gate.
	if (hasWorker(state, workerId)) {
		fail(
			"validation",
			"plugin.scheduled_task_failed",
			`Plugin '${TEST_PLUGIN_ID}' scheduled task registration failed: Worker "${workerId}" is already registered`,
			{ plugin: TEST_PLUGIN_ID },
		);
	}
	if (state.tasks.length >= PLUGIN_MAX_SCHEDULED_TASKS) {
		fail(
			"validation",
			"plugin.registration_limit.scheduled_tasks",
			`Plugin registration limit of ${PLUGIN_MAX_SCHEDULED_TASKS} reached (plugin.registration_limit.scheduled_tasks)`,
			{ limit: PLUGIN_MAX_SCHEDULED_TASKS },
		);
	}
	const { triggers, addedIds } = nextTriggers(task.defaultTriggers, state);
	try {
		const stored: PluginScheduledTaskDefinition = {
			...task,
			id: taskId,
			...(task.defaultTriggers === undefined ? {} : { defaultTriggers: triggers }),
		};
		state.tasks.push(stored);
	} catch (error) {
		releaseTriggerIds(state, addedIds);
		throw error;
	}

	return Promise.resolve();
}

function resolveJob(registeredJobs: readonly PluginJobDefinition[], nameOrId: string): PluginJobDefinition | undefined {
	return registeredJobs.find((job) => job.name === nameOrId || (job.name !== undefined && jobWorkerId(job.name) === nameOrId));
}

function assertJsonLikeData(value: unknown, ancestors: Set<object>): void {
	if (value === null || value === undefined) return;
	if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return;
	// Functions, symbols and bigints have no JSON form; the queue would refuse them.
	if (typeof value !== "object") throw new Error("Job data is not JSON-serializable");
	if (value instanceof Date) return;
	if (ancestors.has(value)) throw new Error("Job data is cyclic");

	ancestors.add(value);
	try {
		for (const child of Object.values(value)) assertJsonLikeData(child, ancestors);
	} finally {
		ancestors.delete(value);
	}
}

/**
 * The wire copy of job data: what the queue stores is JSON, so the test host
 * stores the same round-trip at enqueue time — later mutation of the caller's
 * object is invisible to the handler, and data JSON cannot carry refuses here
 * instead of reaching it.
 */
export function serializeJobData(data: unknown, jobName: string): unknown {
	try {
		assertJsonLikeData(data, new Set());
	} catch {
		fail("validation", "plugin.job_data_invalid", `Plugin job "${jobName}" data must be JSON-serializable`, { job: jobName });
	}
	if (data === undefined) return undefined;

	// Through the wire text, not structuredClone: dates become strings and
	// undefined properties drop away, exactly as they do in the queue.
	const text = JSON.stringify(data);
	const parsed: unknown = JSON.parse(text);

	return parsed;
}

export function enqueueJob(
	state: PluginJobRegistryState,
	enqueuedJobs: EnqueuedPluginJob[],
	registeredJobs: readonly PluginJobDefinition[],
	requireCapability: (capability: PluginCapabilityName) => void,
	nameOrId: string,
	data: unknown,
	options?: PluginEnqueueOptions,
): Promise<PluginJobHandle> {
	return asPromise(() => {
		requireCapability("jobs");
		const job = resolveJob(registeredJobs, nameOrId);
		if (job?.name === undefined) {
			fail("validation", "plugin.job_not_registered", `Plugin job "${nameOrId}" is not registered`, { job: nameOrId });
		}
		const name = job.name;
		const serialized = serializeJobData(data, name);
		const normalized = normalizeEnqueueOptions(options);
		const dedupeKey = normalized?.dedupeKey;
		if (dedupeKey) {
			// Production keeps the existing pending/running row: a duplicate returns
			// its handle (id and operation) and enqueues nothing.
			const existing = state.activeDedupeJobs.get(dedupeMapKey(jobWorkerId(name), dedupeKey));
			if (existing) return { id: existing.id, name, operationId: existing.operationId };
		}
		// Production always attaches the queued row to an operation, generating
		// one when the caller omits it, so the handle and stored entry carry the
		// effective id — including on a later dedupe hit.
		const operationId = normalized?.operationId ?? crypto.randomUUID();
		const id = crypto.randomUUID();
		enqueuedJobs.push({ name, data: serialized, options: { ...normalized, operationId } });
		if (dedupeKey) {
			state.activeDedupeJobs.set(dedupeMapKey(jobWorkerId(name), dedupeKey), { id, operationId, dataKey: dedupeDataKey(serialized) });
		}

		return { id, name, operationId };
	});
}

export function enqueueManyJobs(
	state: PluginJobRegistryState,
	enqueuedJobs: EnqueuedPluginJob[],
	registeredJobs: readonly PluginJobDefinition[],
	requireCapability: (capability: PluginCapabilityName) => void,
	nameOrId: string,
	items: readonly PluginJobBatchItem[],
	commonOptions?: PluginJobBatchOptions,
): Promise<PluginJobHandle[]> {
	return asPromise(() => {
		requireCapability("jobs");
		const job = resolveJob(registeredJobs, nameOrId);
		if (job?.name === undefined) {
			fail("validation", "plugin.job_not_registered", `Plugin job "${nameOrId}" is not registered`, { job: nameOrId });
		}
		const name = job.name;
		const workerId = jobWorkerId(name);
		const opId = commonOptions?.operationId ?? crypto.randomUUID();
		// Every item is serialized before any is stored or claimed, so a bad item enqueues nothing.
		const prepared = items.map((item) => {
			const opts = normalizeEnqueueOptions({ ...item.options, operationId: item.options?.operationId ?? opId });
			const entry: EnqueuedPluginJob = { name, data: serializeJobData(item.data, name), options: opts };

			return { entry, operationId: opts?.operationId ?? opId, dedupeKey: opts?.dedupeKey };
		});
		const handles: PluginJobHandle[] = [];
		for (const { entry, operationId, dedupeKey } of prepared) {
			if (dedupeKey) {
				const mapKey = dedupeMapKey(workerId, dedupeKey);
				const existing = state.activeDedupeJobs.get(mapKey);
				if (existing) {
					handles.push({ id: existing.id, name, operationId: existing.operationId });
					continue;
				}
				const id = crypto.randomUUID();
				enqueuedJobs.push(entry);
				state.activeDedupeJobs.set(mapKey, { id, operationId, dataKey: dedupeDataKey(entry.data) });
				handles.push({ id, name, operationId });
			} else {
				enqueuedJobs.push(entry);
				handles.push({ id: crypto.randomUUID(), name, operationId });
			}
		}

		return handles;
	});
}

/**
 * Releases the active dedupe entry a driver run ran, mirroring the server's
 * pending/running window ending when the job settles. The driver run is not
 * linked to an enqueue handle, so the entry is matched by worker plus the
 * run's operationId when given, else by its serialized data; a run that
 * matches nothing (never enqueued, or data the test never enqueued) releases
 * nothing. Direct handler calls bypass the driver and release nothing.
 */
export function releaseActiveDedupeJob(
	state: PluginJobRegistryState,
	registeredJobs: readonly PluginJobDefinition[],
	nameOrId: string,
	data: unknown,
	operationId: string | undefined,
): void {
	const job = resolveJob(registeredJobs, nameOrId);
	if (job?.name === undefined) return;
	const workerId = `${jobWorkerId(job.name)}\u0000`;
	// A given operationId is the whole match: no entry under it (a run of a job
	// that was never enqueued, or of a different enqueue) releases nothing.
	if (operationId !== undefined) {
		for (const [mapKey, active] of state.activeDedupeJobs) {
			if (mapKey.startsWith(workerId) && active.operationId === operationId) {
				state.activeDedupeJobs.delete(mapKey);

				return;
			}
		}

		return;
	}
	let serialized: unknown;
	try {
		serialized = serializeJobData(data, job.name);
	} catch {
		return;
	}
	const dataKey = dedupeDataKey(serialized);
	for (const [mapKey, active] of state.activeDedupeJobs) {
		if (mapKey.startsWith(workerId) && active.dataKey === dataKey) {
			state.activeDedupeJobs.delete(mapKey);

			return;
		}
	}
}
