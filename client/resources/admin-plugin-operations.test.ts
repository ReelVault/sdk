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
			lastFailureAtMs: 1_700_000_000_000,
			circuitState: "open",
			skipped: 3,
		},
	],
	actions: { reset: { allowed: true } },
};

test("the stats method uses the call-stats endpoint with an optional plugin filter", async () => {
	const { client, sent } = recordingClient(view);

	expect(await client.admin.plugins.getOperationStats()).toEqual(view);
	await client.admin.plugins.getOperationStats("org.example.search");

	expect(sent).toEqual([
		{ method: "GET", url: `${BASE_URL}/admin/plugins/call-stats`, body: undefined },
		{ method: "GET", url: `${BASE_URL}/admin/plugins/call-stats?pluginId=org.example.search`, body: undefined },
	]);
});

test("the reset method deletes the plugin's call stats with an optional operation", async () => {
	const { client, sent } = recordingClient(view);

	await client.admin.plugins.resetOperationCircuits("org.example.search");
	await client.admin.plugins.resetOperationCircuits("org.example.search", { operation: "search.query" });

	expect(sent).toEqual([
		{ method: "DELETE", url: `${BASE_URL}/admin/plugins/org.example.search/call-stats`, body: {} },
		{
			method: "DELETE",
			url: `${BASE_URL}/admin/plugins/org.example.search/call-stats`,
			body: { operation: "search.query" },
		},
	]);
});
