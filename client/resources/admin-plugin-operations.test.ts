import { expect, test } from "bun:test";
import type { PluginOperationStatsView } from "@sdk/common";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

const view: PluginOperationStatsView = {
	stats: [
		{
			pluginId: "org.example.search",
			operation: "search.query",
			phase: "around",
			failures: 2,
			lastFailureAt: 1_700_000_000_000,
			circuitState: "open",
			skipped: 3,
		},
	],
	actions: { reset: { allowed: true } },
};

test("the stats method uses the operations endpoint with an optional plugin filter", async () => {
	const { client, sent } = recordingClient(view);

	expect(await client.admin.getPluginOperationStats()).toEqual(view);
	await client.admin.getPluginOperationStats("org.example.search");

	expect(sent).toEqual([
		{ method: "GET", url: `${BASE_URL}/admin/plugins/operations/stats`, body: undefined },
		{ method: "GET", url: `${BASE_URL}/admin/plugins/operations/stats?pluginId=org.example.search`, body: undefined },
	]);
});

test("the reset method posts an optional operation to the plugin's reset endpoint", async () => {
	const { client, sent } = recordingClient(view);

	await client.admin.resetPluginOperationCircuits("org.example.search");
	await client.admin.resetPluginOperationCircuits("org.example.search", { operation: "search.query" });

	expect(sent).toEqual([
		{ method: "POST", url: `${BASE_URL}/admin/plugins/operations/org.example.search/reset`, body: {} },
		{
			method: "POST",
			url: `${BASE_URL}/admin/plugins/operations/org.example.search/reset`,
			body: { operation: "search.query" },
		},
	]);
});
