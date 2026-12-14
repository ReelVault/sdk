import { describe, expect, test } from "bun:test";
import type { HealthStatus } from "@sdk/common/health";
import { ReelVaultClient } from "../index";

const ORIGIN = "http://reelvault.test";

const degraded: HealthStatus = {
	status: "degraded",
	timestamp: "2026-12-13T00:00:00.000Z",
	uptime: 12,
	environment: "production",
	subsystems: [{ name: "database", status: "unavailable", message: "down" }],
};

function probeClient(respond: () => Response): { client: ReelVaultClient; calls: () => number } {
	let calls = 0;

	return {
		client: new ReelVaultClient({
			baseUrl: ORIGIN,
			fetcher: () => {
				calls++;

				return Promise.resolve(respond());
			},
		}),
		calls: () => calls,
	};
}

describe("health probes", () => {
	test("a 503 with a HealthStatus body resolves as degraded data, without retries", async () => {
		const ready = probeClient(() => Response.json(degraded, { status: 503 }));
		await expect(ready.client.health.ready()).resolves.toEqual(degraded);
		expect(ready.calls()).toBe(1);

		const check = probeClient(() => Response.json(degraded, { status: 503 }));
		await expect(check.client.health.check()).resolves.toEqual(degraded);
		expect(check.calls()).toBe(1);
	});

	test("a 503 whose body is not a HealthStatus still rejects with the 503 error", async () => {
		const { client, calls } = probeClient(() => Response.json({ status: "down" }, { status: 503 }));

		await expect(client.health.ready()).rejects.toMatchObject({ name: "ReelVaultError", status: 503 });
		expect(calls()).toBe(1);
	});

	test("a 503 with a non-date timestamp still rejects with the 503 error", async () => {
		const garbage = { ...degraded, timestamp: "x" };

		const ready = probeClient(() => Response.json(garbage, { status: 503 }));
		await expect(ready.client.health.ready()).rejects.toMatchObject({ name: "ReelVaultError", status: 503 });
		expect(ready.calls()).toBe(1);

		const check = probeClient(() => Response.json(garbage, { status: 503 }));
		await expect(check.client.health.check()).rejects.toMatchObject({ name: "ReelVaultError", status: 503 });
		expect(check.calls()).toBe(1);
	});

	test("live() makes exactly one attempt against a failing server, without retries", async () => {
		const { client, calls } = probeClient(() => new Response("down", { status: 500 }));

		await expect(client.health.live()).rejects.toMatchObject({ name: "ReelVaultError", status: 500 });
		expect(calls()).toBe(1);
	});

	test("a healthy 200 probe resolves as before", async () => {
		const healthy: HealthStatus = { ...degraded, status: "ok", subsystems: [{ name: "database", status: "healthy" }] };
		const { client } = probeClient(() => Response.json(healthy));

		await expect(client.health.ready()).resolves.toEqual(healthy);
	});
});
