import { describe, expect, test } from "bun:test";

import type { MetadataItem } from "../common";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginHistory, PluginHistoryEntry, PluginHistoryReadOptions, PluginHistoryStats, PluginHost } from "./types";
import { PLUGIN_CAPABILITIES, type PluginCapabilityName } from "./vocabulary";

/**
 * Discovery-facing host shapes are compile-time probes: `bun run check-types`
 * fails when an accepted or rejected shape changes.
 */
type ReadOptions = PluginHistoryReadOptions;
type Entry = PluginHistoryEntry;
type Stats = PluginHistoryStats;
type History = NonNullable<PluginHost["history"]>;
type ListOptions = Parameters<PluginHost["metadata"]["list"]>[0];
type Artifacts = PluginHost["artifacts"];

const _discoveryProbes: [
	IsAssignable<"historyRead", PluginCapabilityName>,
	IsAssignable<"historyWrites", PluginCapabilityName>,
	IsAssignable<"discoveryHooks", PluginCapabilityName>,
	IsAssignable<{ profileId: "p"; limit: 10; offset: 5; since: "2026-01-01T00:00:00Z" }, ReadOptions>,
	IsAssignable<{ profileId: 1 }, ReadOptions>,
	IsAssignable<Entry, Awaited<ReturnType<History["read"]>>[number]>,
	IsAssignable<{ mediaFileId: "mf"; metadataId: "md"; profileId: "p" }, Entry>,
	IsAssignable<Stats, Awaited<ReturnType<History["stats"]>>>,
	IsAssignable<{ totalWatchTime: 1; completedCount: 1; topMetadataIds: []; topGenres: [] }, Stats>,
	IsAssignable<{ totalWatchTime: "1" }, Stats>,
	IsAssignable<PluginHost["history"], PluginHistory | undefined>,
	IsAssignable<{ limit: 10; offset: 0 }, ListOptions>,
	IsAssignable<undefined, ListOptions>,
	IsAssignable<MetadataItem[], Awaited<ReturnType<PluginHost["metadata"]["list"]>>>,
	IsAssignable<{ list: Artifacts["list"]; write: Artifacts["write"] }, Artifacts>,
] = [true, false, true, true, false, true, false, true, true, false, true, true, true, true, false];

describe("discovery host contract", () => {
	test("historyRead and discoveryHooks are declared capabilities", () => {
		expect(PLUGIN_CAPABILITIES).toContain("historyRead");
		expect(PLUGIN_CAPABILITIES).toContain("discoveryHooks");
	});

	test("history is an optional capability slot on the host", () => {
		const noHistory: PluginHost["history"] = undefined;
		expect(noHistory).toBeUndefined();
	});
});
