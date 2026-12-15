import { PLUGIN_MAX_JOBS, PLUGIN_MAX_SCHEDULED_TASKS } from "../../common/plugin-runtime-limits";
import type { TaskTrigger } from "../../common/scheduled-tasks";
import type {
	PluginEnqueueOptions,
	PluginJobBatchItem,
	PluginJobBatchOptions,
	PluginJobDefinition,
	PluginJobHandle,
	PluginJobRegistration,
	PluginScheduledTaskDefinition,
} from "../../plugin/jobs";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { asPromise, TEST_PLUGIN_ID } from "../helpers";
import type { EnqueuedPluginJob } from "../types";

/** Cron field ranges (minute, hour, day of month, month, day of week), mirroring the server's `worker-policy.utils`. */
const CRON_RANGES: ReadonlyArray<readonly [number, number]> = [
	[0, 59],
	[0, 23],
	[1, 31],
	[1, 12],
	[0, 6],
];
const CRON_NUMBER_PATTERN = /^\d+$/;
const CRON_FIELD_SEPARATOR = /\s+/;

export interface PluginJobRegistryState {
	jobs: PluginJobDefinition[];
	tasks: PluginScheduledTaskDefinition[];
	jobCount: number;
	taskCount: number;
	triggerCount: number;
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

function invalidCronExpression(expression: string): never {
	return fail("validation", "worker.cron_invalid", `Invalid cron expression: ${expression}`, { expression });
}

function assertCronField(field: string, min: number, max: number, expression: string): void {
	for (const part of field.split(",")) {
		const [rangePart, stepPart, extraPart] = part.split("/");
		if (!rangePart || extraPart) invalidCronExpression(expression);

		if (stepPart && (!CRON_NUMBER_PATTERN.test(stepPart) || Number(stepPart) < 1)) invalidCronExpression(expression);

		if (rangePart === "*") continue;

		const range = rangePart.split("-");
		if (range.length > 2 || !range.every((value) => CRON_NUMBER_PATTERN.test(value))) invalidCronExpression(expression);

		const start = Number(range[0]);
		const end = Number(range[1] ?? range[0]);
		if (start < min || end > max || start > end) invalidCronExpression(expression);
	}
}

/** The server's `assertCronExpression` check, without its compiled matcher: five fields, each in range. */
function assertCronExpression(expression: string): void {
	const fields = expression.trim().split(CRON_FIELD_SEPARATOR);
	if (fields.length !== 5) invalidCronExpression(expression);

	for (const [index, field] of fields.entries()) {
		const range = CRON_RANGES[index];
		if (!range) invalidCronExpression(expression);
		assertCronField(field, range[0], range[1], expression);
	}
}

function nextTriggers(
	triggers: readonly TaskTrigger[] | undefined,
	state: PluginJobRegistryState,
): { triggers: TaskTrigger[]; ids: string[] } {
	const normalized: TaskTrigger[] = [];
	const ids: string[] = [];

	for (const trigger of triggers ?? []) {
		let id = trigger.id;
		if (id === undefined || id.length === 0) {
			do {
				state.triggerCount += 1;
				id = `trigger-${state.triggerCount}`;
			} while (ids.includes(id));
		}
		normalized.push({ ...trigger, id });
		ids.push(id);
	}

	return { triggers: normalized, ids };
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
	const stored: PluginJobDefinition<TData, TResult> = { ...definition, name };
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
	const { triggers, ids } = nextTriggers(
		definition.triggers ?? definition.schedule?.triggers ?? definition.schedule?.defaultTriggers,
		state,
	);
	state.jobs.push(normalizeStoredJob(definition, name, triggers));

	return Promise.resolve({
		id: workerId,
		name,
		triggerIds: ids,
		enqueue: (data, options) => enqueueJob(enqueuedJobs, state.jobs, (capability) => requireCapability(capability), name, data, options),
		enqueueMany: (items, commonOptions) =>
			enqueueManyJobs(enqueuedJobs, state.jobs, (capability) => requireCapability(capability), name, items, commonOptions),
	});
}

export function registerScheduledTask(
	state: PluginJobRegistryState,
	requireCapability: (capability: PluginCapabilityName) => void,
	task: PluginScheduledTaskDefinition,
): Promise<void> {
	requireCapability("jobs");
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
	const { triggers } = nextTriggers(task.defaultTriggers, state);
	const stored: PluginScheduledTaskDefinition = {
		...task,
		id: taskId,
		...(task.defaultTriggers === undefined ? {} : { defaultTriggers: triggers }),
	};
	state.tasks.push(stored);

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
			fail("not_found", "plugin.job_not_found", `Plugin job "${nameOrId}" is not registered`, { job: nameOrId });
		}
		const name = job.name;
		const serialized = serializeJobData(data, name);
		enqueuedJobs.push({ name, data: serialized, options });

		return { id: crypto.randomUUID(), name, operationId: options?.operationId };
	});
}

export function enqueueManyJobs(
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
			fail("not_found", "plugin.job_not_found", `Plugin job "${nameOrId}" is not registered`, { job: nameOrId });
		}
		const name = job.name;
		const opId = commonOptions?.operationId ?? crypto.randomUUID();
		// Every item is serialized before any is stored, so a bad item enqueues nothing.
		const prepared = items.map((item) => {
			const opts = { ...item.options, operationId: item.options?.operationId ?? opId };

			return { entry: { name, data: serializeJobData(item.data, name), options: opts }, operationId: opId };
		});
		for (const { entry } of prepared) enqueuedJobs.push(entry);

		return prepared.map(({ operationId }) => ({ id: crypto.randomUUID(), name, operationId }));
	});
}
