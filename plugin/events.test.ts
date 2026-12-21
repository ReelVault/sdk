import { describe, expect, test } from "bun:test";

import { createPluginEventPayload, type PluginEventInput } from "./events";

const realCrypto = globalThis.crypto;

const V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Runs `work` with `globalThis.crypto` replaced, restoring the real one afterwards. */
async function withCrypto<T>(value: unknown, work: () => Promise<T> | T): Promise<T> {
	Object.defineProperty(globalThis, "crypto", { value, configurable: true, writable: true });
	try {
		return await work();
	} finally {
		Object.defineProperty(globalThis, "crypto", { value: realCrypto, configurable: true, writable: true });
	}
}

describe("createPluginEventPayload", () => {
	test("freezes the payload deeply, nested objects and arrays included", () => {
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "playlist",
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
			type: "playlist",
			title: "Saved",
			data: { nested: { counts: [1, 2] } },
		};
		const payload = createPluginEventPayload(input);

		expect(Object.isFrozen(input)).toBe(false);
		expect(Object.isFrozen(input.data)).toBe(false);
		input.data!.nested = { counts: [9] };

		expect(payload.data).toEqual({ nested: { counts: [1, 2] } });
	});

	test("a cyclic graph and shared references survive the clone as one graph", () => {
		const shared = { count: 1 };
		const data: Record<string, unknown> = { first: shared, second: shared };
		data.self = data;
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "playlist",
			title: "Saved",
			data,
		});

		expect(payload.data?.self).toBe(payload.data);
		expect(payload.data?.first).toBe(payload.data?.second);
		expect(payload.data?.first).not.toBe(shared);
		expect(Object.isFrozen(payload.data?.first)).toBe(true);
	});

	test("a Date in data is cloned, and its time slot stays mutable through the freeze", () => {
		const when = new Date("2026-01-01T00:00:00.000Z");
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "playlist",
			title: "Saved",
			data: { when },
		});
		const payloadWhen = payload.data?.when as Date;

		expect(payloadWhen).toBeInstanceOf(Date);
		expect(payloadWhen).not.toBe(when);
		expect(payloadWhen.getTime()).toBe(when.getTime());
		// The freeze holds properties, not the Date's internal slot: every
		// handler sharing this payload sees the new time, the input does not.
		payloadWhen.setTime(Date.parse("2026-06-01T00:00:00.000Z"));
		expect(payload.data?.when).toBe(payloadWhen);
		expect(payloadWhen.getTime()).toBe(Date.parse("2026-06-01T00:00:00.000Z"));
		expect(when.getTime()).toBe(Date.parse("2026-01-01T00:00:00.000Z"));
	});

	test("a function in data refuses with the clone error instead of being dropped", () => {
		let caught: unknown;
		try {
			createPluginEventPayload<"notification.created">({
				notificationId: "n-1",
				userId: "user-1",
				type: "playlist",
				title: "Saved",
				data: { run: () => 1 },
			});
		} catch (error) {
			caught = error;
		}

		expect(caught).toMatchObject({ name: "DataCloneError" });
	});

	test("a mutation of a nested field does not reach the payload another handler sees", () => {
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "playlist",
			title: "Saved",
			data: { nested: { count: 1 } },
		});
		const nested = payload.data?.nested as { count: number };

		expect(() => {
			nested.count = 99;
		}).toThrow(TypeError);
		expect(nested.count).toBe(1);
	});

	test("generates the envelope ids without crypto.randomUUID, as on a plain-HTTP origin", async () => {
		let calls = 0;
		const payload = await withCrypto(
			{
				getRandomValues: (target: Uint8Array) => {
					calls += 1;
					target.fill(calls);
					return target;
				},
			},
			() => createPluginEventPayload<"notification.created">({ notificationId: "n-1", userId: "user-1", type: "playlist", title: "Saved" }),
		);

		expect(payload.eventId).toMatch(V4_PATTERN);
		expect(payload.correlationId).toMatch(V4_PATTERN);
		expect(payload.eventId).not.toBe(payload.correlationId);
	});

	test("keeps an explicit correlationId instead of generating one", () => {
		const payload = createPluginEventPayload<"notification.created">({
			notificationId: "n-1",
			userId: "user-1",
			type: "playlist",
			title: "Saved",
			correlationId: "job-42",
		});

		expect(payload.correlationId).toBe("job-42");
	});
});
