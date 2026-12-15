import type { Logger } from "../../common/logger";
import { PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE } from "../../common/plugin-runtime-limits";
import {
	PLUGIN_OPERATION_CAPABILITIES,
	PLUGIN_OPERATION_PHASES,
	type PluginAfterHandler,
	type PluginAroundHandler,
	type PluginBeforeHandler,
	type PluginOperationId,
	type PluginOperationInput,
	type PluginOperationOutput,
	type PluginOperationPhase,
	PluginOperationRejection,
} from "../../plugin/operations";
import { fail, PluginTestHostError } from "../errors";
import { deepFreeze, TEST_PLUGIN_ID, toError, withTimeout } from "../helpers";
import type { PluginOperationRegistration } from "../types";
import type { UseCapability } from "./registries";

/** One registered handler, stamped with its plugin and priority as the production bus stamps a contribution. */
export interface OperationHandlerEntry<THandler> {
	pluginId: string;
	priority: number;
	handler: THandler;
}

/** The handlers registered for one operation, per phase in registration order. */
export interface OperationHandlers<TId extends PluginOperationId> {
	before: Array<OperationHandlerEntry<PluginBeforeHandler<TId>>>;
	around: Array<OperationHandlerEntry<PluginAroundHandler<TId>>>;
	after: Array<OperationHandlerEntry<PluginAfterHandler<TId>>>;
}

/** Every operation's handler tables; an operation appears once a handler registers for it. */
export type OperationHandlerTables = { [TId in PluginOperationId]?: OperationHandlers<TId> };

/**
 * One phase's registration, typed against the SDK handler for that phase.
 * `pluginId` defaults to the test plugin and `priority` to the production
 * bus default of 100; both exist so the registration helper can carry the
 * production bus's per-plugin identity and ordering when its tables are
 * driven directly. The public `PluginOperations` surface stays priority-free.
 */
export type OperationRegistration<TId extends PluginOperationId> =
	| { phase: "before"; handler: PluginBeforeHandler<TId>; pluginId?: string | undefined; priority?: number | undefined }
	| { phase: "after"; handler: PluginAfterHandler<TId>; pluginId?: string | undefined; priority?: number | undefined }
	| { phase: "around"; handler: PluginAroundHandler<TId>; pluginId?: string | undefined; priority?: number | undefined };

function operationRejected(id: PluginOperationId, phase: PluginOperationPhase, error: PluginOperationRejection): PluginTestHostError {
	return new PluginTestHostError("forbidden", "plugin.operation_rejected", error.message, error, {
		operation: id,
		phase,
		plugin: TEST_PLUGIN_ID,
	});
}

function isPluginOperationId(id: unknown): id is PluginOperationId {
	return typeof id === "string" && Object.hasOwn(PLUGIN_OPERATION_PHASES, id);
}

/**
 * Records one interception: the capability gate and the public registration
 * list stay as they were, but the handler is now kept for `runOperation`, and
 * a phase the operation does not expose is refused like production refuses it.
 * An id outside the catalog — including inherited names such as `__proto__`,
 * `constructor` or `toString`, which a plain index would resolve to prototype
 * members — refuses with the same code before the capability check, leaving
 * the tables untouched.
 * Registration parity with the production bus `insert` follows: a plugin
 * registering twice in one phase is refused (`plugin.operation_duplicate`,
 * checked first) and a phase already carrying
 * `PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE` handlers refuses the next one
 * (`plugin.operation_limit`) — either refusal leaves the tables untouched.
 * Accepted handlers join their phase table in bus order (priority ascending,
 * then plugin id; the registration's `priority` defaults to 100), exactly as
 * the production `insert` sorts.
 */
export function registerOperationHandler<TId extends PluginOperationId>(
	tables: OperationHandlerTables,
	registered: PluginOperationRegistration[],
	checkCapability: UseCapability,
	id: TId,
	registration: OperationRegistration<TId>,
): void {
	const { phase } = registration;
	if (!isPluginOperationId(id)) {
		const operation = String(id);
		fail("validation", "plugin.operation_phase_unsupported", `Operation ${operation} does not expose the ${phase} phase`, {
			operation,
			phase,
		});
	}
	checkCapability(PLUGIN_OPERATION_CAPABILITIES[id]);
	if (!PLUGIN_OPERATION_PHASES[id].includes(phase)) {
		fail("validation", "plugin.operation_phase_unsupported", `Operation ${id} does not expose the ${phase} phase`, {
			operation: id,
			phase,
		});
	}
	let entry = tables[id];
	if (!entry) {
		entry = { before: [], around: [], after: [] };
		// A computed key keeps the write independent of the other operations'
		// input shapes; reads through `id` recover the specific handler types.
		Object.assign(tables, { [id]: entry });
	}
	const pluginId = registration.pluginId ?? TEST_PLUGIN_ID;
	const priority = registration.priority ?? 100;
	let entries: Array<{ pluginId: string; priority: number }>;
	if (registration.phase === "before") entries = entry.before;
	else if (registration.phase === "after") entries = entry.after;
	else entries = entry.around;
	if (entries.some((registeredEntry) => registeredEntry.pluginId === pluginId)) {
		fail("conflict", "plugin.operation_duplicate", `Plugin ${pluginId} already registers ${phase} on ${id}`, {
			operation: id,
			phase,
			plugin: pluginId,
		});
	}
	if (entries.length >= PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE) {
		fail("validation", "plugin.operation_limit", `Operation ${id} has too many ${phase} handlers`, {
			operation: id,
			phase,
			max: PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE,
		});
	}
	if (registration.phase === "before") entry.before.push({ pluginId, priority, handler: registration.handler });
	else if (registration.phase === "after") entry.after.push({ pluginId, priority, handler: registration.handler });
	else entry.around.push({ pluginId, priority, handler: registration.handler });
	// The phase table stays in production bus order: priority ascending, then plugin id.
	entries.sort((left, right) => left.priority - right.priority || left.pluginId.localeCompare(right.pluginId));
	registered.push({ id, phase });
}

/**
 * Runs one operation through its registered handlers around `execute`, as the
 * production bus does: `before` transforms a cloned, frozen input in order,
 * `around` wraps execution as a `next` chain (the last registered handler is
 * outermost, mirroring the bus's reversed priority order), and `after`
 * transforms the output in reverse order. A handler's rejection stops the
 * operation with `plugin.operation_rejected`; any other failure or a timeout
 * is logged and skipped, so one handler cannot break the operation. A failing
 * `around` still runs the rest of the chain once, never twice.
 * An id outside the catalog — plain unknown ids and inherited names such as
 * `__proto__`, `constructor` or `toString` alike — refuses with
 * `plugin.operation_phase_unsupported` before `execute` runs, like registration
 * refuses it: the catalog is a closed union, so an unknown id is a caller bug
 * (a typo in untyped code) and running the core call unintercepted would hide
 * it. The driver runs every phase, so unlike registration the refusal params
 * carry only the operation. A catalogued id with no handlers still runs
 * `execute` directly.
 */
export async function runOperation<TId extends PluginOperationId>(
	tables: OperationHandlerTables,
	logger: Logger,
	timeoutMs: number,
	id: TId,
	input: PluginOperationInput<TId>,
	execute: (input: PluginOperationInput<TId>) => Promise<PluginOperationOutput<TId>>,
): Promise<PluginOperationOutput<TId>> {
	if (!isPluginOperationId(id)) {
		const operation = String(id);
		fail("validation", "plugin.operation_phase_unsupported", `Operation ${operation} is not a known plugin operation`, {
			operation,
		});
	}
	const handlers = tables[id];
	if (!handlers || (handlers.before.length === 0 && handlers.around.length === 0 && handlers.after.length === 0)) {
		return await execute(input);
	}

	let currentInput: PluginOperationInput<TId> = input;
	for (const { handler } of handlers.before) {
		const frozen = deepFreeze(structuredClone(currentInput));
		try {
			const transformed = await withTimeout(() => handler(frozen), timeoutMs);
			if (transformed !== undefined) currentInput = transformed;
		} catch (error) {
			if (error instanceof PluginOperationRejection) throw operationRejected(id, "before", error);
			logger.error(`Plugin operation ${id} before failed`, toError(error));
		}
	}

	const frozenInput = deepFreeze(structuredClone(currentInput));
	let downstream: () => Promise<PluginOperationOutput<TId>> = async () => await execute(currentInput);
	for (const { handler } of handlers.around) {
		const inner = downstream;
		downstream = async (): Promise<PluginOperationOutput<TId>> => {
			let nextPromise: Promise<PluginOperationOutput<TId>> | undefined;
			const downstreamState: { rejected: boolean; error: unknown } = { rejected: false, error: undefined };
			const next = (): Promise<PluginOperationOutput<TId>> => {
				nextPromise ??= (async (): Promise<PluginOperationOutput<TId>> => {
					try {
						return await inner();
					} catch (error) {
						downstreamState.rejected = true;
						downstreamState.error = error;
						throw error;
					}
				})();

				return nextPromise;
			};
			try {
				return await withTimeout(() => handler(frozenInput, next), timeoutMs);
			} catch (error) {
				if (error instanceof PluginOperationRejection) throw operationRejected(id, "around", error);
				// A downstream rejection is passed through, not counted as this handler's failure.
				if (downstreamState.rejected && error === downstreamState.error) throw error;
				logger.error(`Plugin operation ${id} around failed`, toError(error));

				return await next();
			}
		};
	}
	let currentOutput = await downstream();

	for (const { handler } of handlers.after.toReversed()) {
		const frozenOutput = deepFreeze(structuredClone(currentOutput));
		try {
			const transformed = await withTimeout(() => handler(frozenInput, frozenOutput), timeoutMs);
			if (transformed !== undefined) currentOutput = transformed;
		} catch (error) {
			if (error instanceof PluginOperationRejection) throw operationRejected(id, "after", error);
			logger.error(`Plugin operation ${id} after failed`, toError(error));
		}
	}

	return currentOutput;
}
