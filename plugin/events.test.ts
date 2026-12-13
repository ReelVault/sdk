import { describe, expect, test } from "bun:test";
import { createPluginEventPayload, type PluginEventInput } from "./events";

describe("createPluginEventPayload", () => {
	test("freezes the payload deeply, nested objects and arrays included", () => {
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "watchlist",
			title: "Saved",
			data: { nested: { counts: [1, 2] } },
		});

		expect(Object.isFrozen(payload)).toBe(true);
		expect(Object.isFrozen(payload.data)).toBe(true);
		expect(Object.isFrozen(payload.data?.nested)).toBe(true);
		const counts = (payload.data?.nested as { counts: number[] } | undefined)?.counts;
		expect(Object.isFrozen(counts)).toBe(true);
	});

	test("leaves the caller's input unfrozen and isolated from the payload", () => {
		const input: PluginEventInput<"notification.created"> = {
			notificationId: "n-1",
			userId: "user-1",
			type: "watchlist",
			title: "Saved",
			data: { nested: { counts: [1, 2] } },
		};
		const payload = createPluginEventPayload(input);

		expect(Object.isFrozen(input)).toBe(false);
		expect(Object.isFrozen(input.data)).toBe(false);
		input.data!.nested = { counts: [9] };

		expect(payload.data).toEqual({ nested: { counts: [1, 2] } });
	});

	test("a mutation of a nested field does not reach the payload another handler sees", () => {
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "watchlist",
			title: "Saved",
			data: { nested: { count: 1 } },
		});
		const nested = payload.data?.nested as { count: number };

		expect(() => {
			nested.count = 99;
		}).toThrow(TypeError);
		expect(nested.count).toBe(1);
	});
});
