import { expect, test } from "bun:test";

import { checkPropertyAsync, custom } from "../../tests/helpers/property.helper";
import { TimeoutError } from "./errors";
import { TokenManager, TokenRefreshTimeoutError } from "./token-manager";

test("concurrent refreshes share one call, and the next refresh runs again", async () => {
	await checkPropertyAsync(
		custom((random) => ({ callers: 1 + Math.floor(random() * 20), token: `token-${Math.floor(random() * 100)}` })),
		async ({ callers, token }) => {
			const manager = new TokenManager();
			let calls = 0;
			let release!: (value: string) => void;
			const gate = new Promise<string>((resolve) => {
				release = resolve;
			});

			const pending = Array.from({ length: callers }, () =>
				manager.refresh(() => {
					calls++;

					return gate;
				}),
			);

			// The refresher runs after one yield, so every concurrent caller has joined by now.
			await Promise.resolve();
			expect(calls).toBe(1);

			release(token);
			expect(await Promise.all(pending)).toEqual(Array.from({ length: callers }, () => token));

			expect(await manager.refresh(() => `${token}-next`)).toBe(`${token}-next`);
		},
		{ runs: 100, seed: 0x544f4b45 },
	);
});

test("a failed refresh rejects every waiter and does not poison the next call", async () => {
	const manager = new TokenManager();
	let calls = 0;
	const failing = Array.from({ length: 5 }, () =>
		manager.refresh(() => {
			calls++;
			throw new Error("refresh failed");
		}),
	);

	const settled = await Promise.allSettled(failing);

	expect(calls).toBe(1);
	expect(settled.every((result) => result.status === "rejected")).toBe(true);
	expect(await manager.refresh(() => "recovered")).toBe("recovered");
});

test("TokenRefreshTimeoutError serializes its message and timeoutMs, also as a TimeoutError cause", () => {
	const error = new TokenRefreshTimeoutError(2500);

	expect(error.toJSON()).toEqual({
		name: "TokenRefreshTimeoutError",
		message: "Token refresh timed out after 2500ms",
		timeoutMs: 2500,
	});
	expect(JSON.stringify(error)).toContain('"message":"Token refresh timed out after 2500ms"');

	const wrapped = new TimeoutError("http://reelvault.test/v1/x", 2500, error);
	expect(wrapped.toJSON().cause).toEqual({
		name: "TokenRefreshTimeoutError",
		message: "Token refresh timed out after 2500ms",
		timeoutMs: 2500,
	});
});

test("the first caller's signal governs a shared refresh, so a waiter's abort does not cancel it", async () => {
	const manager = new TokenManager();
	const first = new AbortController();
	const second = new AbortController();
	let seenSignal: AbortSignal | undefined;
	let release!: (value: string) => void;
	const gate = new Promise<string>((resolve) => {
		release = resolve;
	});

	const leader = manager.refresh((signal) => {
		seenSignal = signal;

		return gate;
	}, first.signal);
	const waiter = manager.refresh(() => "unused", second.signal);

	await Promise.resolve();
	expect(seenSignal).toBe(first.signal);

	second.abort();
	release("token");

	expect(await leader).toBe("token");
	expect(await waiter).toBe("token");
});

test("a refresh past its budget is abandoned, the next one runs again and the late settlement is ignored", async () => {
	const manager = new TokenManager();
	let releaseAbandoned!: (value: string) => void;
	const abandonedGate = new Promise<string>((resolve) => {
		releaseAbandoned = resolve;
	});
	let abandonedCalls = 0;
	const abandoned = manager.refresh(
		() => {
			abandonedCalls++;

			return abandonedGate;
		},
		undefined,
		20,
	);

	const timeoutFailure = await abandoned.then(
		() => null,
		(error: unknown) => error,
	);
	expect(timeoutFailure).toBeInstanceOf(TokenRefreshTimeoutError);
	expect(abandonedCalls).toBe(1);

	// The manager is not poisoned: the next refresh starts and completes while the abandoned one is still pending.
	let releaseSecond!: (value: string) => void;
	const secondGate = new Promise<string>((resolve) => {
		releaseSecond = resolve;
	});
	let secondCalls = 0;
	const second = manager.refresh(() => {
		secondCalls++;

		return secondGate;
	});

	// The abandoned refresher settles late: its token reaches nobody and the newer refresh is undisturbed.
	releaseAbandoned("late-token");
	await new Promise((resolve) => {
		setTimeout(resolve, 0);
	});
	const joined = manager.refresh(() => {
		secondCalls++;

		return "should-not-run";
	});
	expect(joined).toBe(second);

	releaseSecond("second-token");
	expect(await second).toBe("second-token");
	expect(secondCalls).toBe(1);
	expect(await manager.refresh(() => "third")).toBe("third");
});

test("the first caller's abort abandons a refresh whose refresher ignores the signal", async () => {
	const manager = new TokenManager();
	const controller = new AbortController();
	const reason = new Error("caller gave up");
	let release!: (value: string) => void;
	const pending = manager.refresh(
		() =>
			new Promise<string>((resolve) => {
				release = resolve;
			}),
		controller.signal,
	);

	await Promise.resolve();
	controller.abort(reason);

	const failure = await pending.then(
		() => null,
		(error: unknown) => error,
	);
	expect(failure).toBe(reason);

	release("late-token");
	expect(await manager.refresh(() => "recovered")).toBe("recovered");
});

test("an empty or non-string token resolves to undefined", async () => {
	const manager = new TokenManager();

	expect(await manager.refresh(() => "")).toBeUndefined();
	expect(await manager.refresh(() => "token")).toBe("token");
});
