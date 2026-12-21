import { describe, expect, test } from "bun:test";

import { API_CONTRACT_VERSION } from "@sdk/common";
import type { HealthStatus } from "@sdk/common/health";

import { ReelVaultClient } from "../index";

const ORIGIN = "http://reelvault.test";

const degraded: HealthStatus = {
	status: "degraded",
	timestamp: "2026-12-13T00:00:00.000Z",
	uptime: 12,
	environment: "production",
	subsystems: [{ name: "database", status: "unavailable", message: "down" }],
	apiContractVersion: API_CONTRACT_VERSION,
};

function probeClient(respond: () => Response): { client: ReelVaultClient; calls: () => number; urls: string[] } {
	let calls = 0;
	const urls: string[] = [];

	return {
		client: new ReelVaultClient({
			baseUrl: ORIGIN,
			fetcher: (url) => {
				calls++;
				urls.push(url);

				return Promise.resolve(respond());
			},
		}),
		calls: () => calls,
		urls,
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

	test("check({ fresh: true }) asks the server for a fresh probe; without it no query is sent", async () => {
		const healthy: HealthStatus = { ...degraded, status: "ok", subsystems: [{ name: "database", status: "healthy" }] };
		const { client, urls } = probeClient(() => Response.json(healthy));

		await expect(client.health.check({ fresh: true })).resolves.toEqual(healthy);
		await expect(client.health.check()).resolves.toEqual(healthy);
		await expect(client.health.check({ fresh: false })).resolves.toEqual(healthy);

		expect(urls).toEqual([`${ORIGIN}/v1/health?fresh=true`, `${ORIGIN}/v1/health`, `${ORIGIN}/v1/health`]);
	});

	test("a healthy 200 probe resolves as before", async () => {
		const healthy: HealthStatus = { ...degraded, status: "ok", subsystems: [{ name: "database", status: "healthy" }] };
		const { client } = probeClient(() => Response.json(healthy));

		await expect(client.health.ready()).resolves.toEqual(healthy);
	});
});
