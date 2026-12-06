import { expect, test } from "bun:test";
import { checkPropertyAsync, custom } from "../../tests/helpers/property.helper";
import { TokenManager } from "./token-manager";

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

test("an empty or non-string token resolves to undefined", async () => {
	const manager = new TokenManager();

	expect(await manager.refresh(() => "")).toBeUndefined();
	expect(await manager.refresh(() => "token")).toBe("token");
});
