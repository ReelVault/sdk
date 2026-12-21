import { describe, expect, test } from "bun:test";

import type { RealtimeEventName, RealtimePayload } from "../common/realtime";
import type { PluginUiHost } from "./ui-host";

describe("plugin UI host events", () => {
	test("onEvent delivers the per-event typed payload, accepts plugin events and unsubscribes", () => {
		// Storage erases the per-event payload to `never` (a handler for a specific
		// payload accepts a `never` call), the same erasure a real host performs
		// where it forwards to its untyped subscription registry.
		const listeners = new Map<string, (payload: never) => void>();
		const emit = (event: string, payload: unknown) => listeners.get(event)?.(payload as never);
		const host: PluginUiHost = {
			protocolVersion: 2,
			pluginId: "test-plugin",
			context: {
				protocolVersion: 2,
				pluginId: "test-plugin",
				params: {},
				locale: "en",
				theme: "dark",
				apiBaseUrl: "https://reelvault.test/v1",
			},
			api: { call: () => Promise.reject(new Error("unused")) },
			navigate: () => undefined,
			openDialog: () => undefined,
			close: () => undefined,
			toast: () => undefined,
			getPlayerState: () => ({}),
			play: () => undefined,
			pause: () => undefined,
			seek: () => undefined,
			setRate: () => undefined,
			setVolume: () => undefined,
			onPlayerState: () => () => undefined,
			onContext: () => () => undefined,
			onEvent<E extends RealtimeEventName>(event: E, listener: (payload: RealtimePayload<E>) => void) {
				listeners.set(event, listener);

				return () => {
					listeners.delete(event);
				};
			},
		};

		const started: string[] = [];
		const offStarted = host.onEvent("playback:session:started", (payload) => {
			const sessionId: string = payload.sessionId;

			started.push(sessionId);
		});
		emit("playback:session:started", { sessionId: "session-7", mediaFileId: "mf-1" });
		expect(started).toEqual(["session-7"]);

		offStarted();
		expect(listeners.has("playback:session:started")).toBe(false);

		const roomPayloads: unknown[] = [];
		host.onEvent(`plugin:${host.pluginId}:room`, (payload) => {
			roomPayloads.push(payload);
		});
		emit(`plugin:${host.pluginId}:room`, { text: "hello" });
		expect(roomPayloads).toEqual([{ text: "hello" }]);

		// @ts-expect-error a typo'd event name is outside the realtime vocabulary
		host.onEvent("media:changed", () => undefined);
		host.onEvent("playback:session:started", (payload) => {
			// @ts-expect-error sessionId is a string in this event's payload, not a number
			const sessionId: number = payload.sessionId;

			started.push(String(sessionId));
		});
	});
});
