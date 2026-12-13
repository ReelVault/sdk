import type { Logger } from "../../common/logger";
import { createPluginEventPayload, type PluginEventInput, type PluginEventName } from "../../plugin/events";
import { mapConcurrent, toError, withTimeout } from "../helpers";

export type ErasedEventHandler = (payload: never) => void | Promise<void>;

/**
 * Fires one event at the registered handlers. As in production, a failing or
 * slow handler never reaches the publisher.
 */
export async function emitPluginEvent<TEvent extends PluginEventName>(
	eventHandlers: ReadonlyMap<PluginEventName, ReadonlySet<ErasedEventHandler>>,
	event: TEvent,
	input: PluginEventInput<TEvent>,
	options: { concurrency: number; timeoutMs: number; logger: Logger },
): Promise<void> {
	const handlers = eventHandlers.get(event);
	if (!handlers || handlers.size === 0) return;

	const payload = createPluginEventPayload(input);
	await mapConcurrent([...handlers], options.concurrency, async (handler) => {
		try {
			await withTimeout(async () => {
				await Reflect.apply(handler, undefined, [payload]);
			}, options.timeoutMs);
		} catch (error) {
			options.logger.error(`Plugin event handler for "${event}" failed`, toError(error));
		}
	});
}
