import { PLUGIN_MAX_JOBS } from "../../common/plugin-runtime-limits";
import type { PluginEnqueueOptions, PluginJobDefinition, PluginJobHandle } from "../../plugin/jobs";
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

export function registerJob(
	registeredJobs: PluginJobDefinition[],
	useCapability: (capability: PluginCapabilityName) => void,
	definition: PluginJobDefinition,
): Promise<void> {
	useCapability("jobs");
	if (!definition.name) {
		fail("validation", "plugin.job_name_required", "Plugin job name must be non-empty");
	}
	// Production refuses a job without a handler function right after the
	// name check, before its schedule is validated.
	if (typeof definition.handler !== "function") {
		fail(
			"validation",
			"plugin.job_handler_missing",
			`Plugin '${TEST_PLUGIN_ID}' job '${definition.name}' is missing a valid 'handler' function.`,
			{ plugin: TEST_PLUGIN_ID, job: definition.name },
		);
	}
	// Production validates the schedule between the name and duplicate checks.
	if (definition.schedule?.cron) assertCronExpression(definition.schedule.cron);
	if (registeredJobs.some((job) => job.name === definition.name)) {
		fail("validation", "plugin.job_duplicate", `Plugin job ${definition.name} is registered more than once`, { job: definition.name });
	}
	if (registeredJobs.length >= PLUGIN_MAX_JOBS) {
		fail(
			"validation",
			"plugin.registration_limit.jobs",
			`Plugin registration limit of ${PLUGIN_MAX_JOBS} reached (plugin.registration_limit.jobs)`,
			{
				limit: PLUGIN_MAX_JOBS,
			},
		);
	}
	registeredJobs.push(definition);

	return Promise.resolve();
}

function assertJobRegistered(registeredJobs: readonly PluginJobDefinition[], name: string): void {
	if (!registeredJobs.some((job) => job.name === name)) {
		fail("not_found", "plugin.job_not_found", `Plugin job "${name}" is not registered`, { job: name });
	}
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
	useCapability: (capability: PluginCapabilityName) => void,
	name: string,
	data: unknown,
	options?: PluginEnqueueOptions,
): Promise<PluginJobHandle> {
	return asPromise(() => {
		useCapability("jobs");
		assertJobRegistered(registeredJobs, name);
		const serialized = serializeJobData(data, name);
		enqueuedJobs.push({ name, data: serialized, options });

		return { id: crypto.randomUUID(), name, operationId: options?.operationId };
	});
}

export function enqueueManyJobs(
	enqueuedJobs: EnqueuedPluginJob[],
	registeredJobs: readonly PluginJobDefinition[],
	useCapability: (capability: PluginCapabilityName) => void,
	name: string,
	items: Array<{ data: unknown; options?: PluginEnqueueOptions }>,
	commonOptions?: { operationId?: string; reference?: { type: string; id: string } },
): Promise<PluginJobHandle[]> {
	return asPromise(() => {
		useCapability("jobs");
		assertJobRegistered(registeredJobs, name);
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
