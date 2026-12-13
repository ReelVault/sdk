import {
	PLUGIN_HISTORY_DEFAULT_LIMIT as HISTORY_DEFAULT_LIMIT,
	PLUGIN_HISTORY_MAX_LIMIT as HISTORY_MAX_LIMIT,
} from "../../common/plugin-runtime-limits";
import type { PluginHistory, PluginHistoryEntry, PluginHistoryStats } from "../../plugin/media-write";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";

/** What the history capability needs from the host: the gated capability check and the stored entries. */
export interface HistoryCapabilityContext {
	gated: <T>(capability: PluginCapabilityName, work: () => T) => Promise<T>;
	entries: readonly PluginHistoryEntry[];
}

/** The production page bounds: default 100, clamped to 1–5000; an unusable limit reads as the default. */
function pageLimit(limit: number | undefined): number {
	const truncated = Math.trunc(limit ?? HISTORY_DEFAULT_LIMIT);

	return Number.isNaN(truncated) ? HISTORY_DEFAULT_LIMIT : Math.min(Math.max(truncated, 1), HISTORY_MAX_LIMIT);
}

/** The production page bounds: a negative or unusable offset reads as the start of the list. */
function pageOffset(offset: number | undefined): number {
	const truncated = Math.trunc(offset ?? 0);

	return Number.isNaN(truncated) ? 0 : Math.max(0, truncated);
}

/** An ISO 8601 lower bound; an invalid date is refused instead of silently matching nothing, as in production. */
function parseSince(since: string | undefined): number | undefined {
	if (since === undefined) return undefined;

	const time = new Date(since).getTime();
	if (Number.isNaN(time)) {
		fail("validation", "plugin.history.invalid_since", "Invalid history since timestamp", { since });
	}

	return time;
}

export function createHistoryCapability({ gated, entries }: HistoryCapabilityContext): PluginHistory {
	const read = async (options: {
		profileId?: string | undefined;
		limit?: number | undefined;
		offset?: number | undefined;
		since?: string | undefined;
	}): Promise<PluginHistoryEntry[]> =>
		await gated("historyRead", () => {
			const since = parseSince(options.since);
			const offset = pageOffset(options.offset);
			const limit = pageLimit(options.limit);

			return entries
				.filter((entry) => options.profileId === undefined || entry.profileId === options.profileId)
				.filter((entry) => since === undefined || new Date(entry.watchedAt).getTime() >= since)
				.toSorted((left, right) => new Date(right.watchedAt).getTime() - new Date(left.watchedAt).getTime())
				.slice(offset, offset + limit)
				.map((entry) => structuredClone(entry));
		});
	const stats = async (options?: { profileId?: string | undefined }): Promise<PluginHistoryStats> =>
		await gated("historyRead", () => {
			const counts = new Map<string, number>();
			let totalWatchTime = 0;
			let completedCount = 0;
			for (const entry of entries) {
				if (options?.profileId !== undefined && entry.profileId !== options.profileId) continue;
				totalWatchTime += entry.position ?? 0;
				if (entry.completed) completedCount += 1;
				counts.set(entry.metadataId, (counts.get(entry.metadataId) ?? 0) + 1);
			}
			const topMetadataIds = [...counts.entries()]
				.toSorted((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
				.slice(0, 5)
				.map(([metadataId, count]) => ({ metadataId, count }));

			return { totalWatchTime, completedCount, topMetadataIds, topGenres: [] };
		});

	return { read, stats };
}
