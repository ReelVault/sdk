import type { PluginHistory, PluginHistoryEntry, PluginHistoryStats } from "../../plugin/media-write";
import type { PluginCapabilityName } from "../../plugin/vocabulary";

/** What the history capability needs from the host: the gated capability check and the stored entries. */
export interface HistoryCapabilityContext {
	gated: <T>(capability: PluginCapabilityName, work: () => T) => Promise<T>;
	entries: readonly PluginHistoryEntry[];
}

export function createHistoryCapability({ gated, entries }: HistoryCapabilityContext): PluginHistory {
	const read = async (options: {
		profileId?: string | undefined;
		limit?: number | undefined;
		offset?: number | undefined;
		since?: string | undefined;
	}): Promise<PluginHistoryEntry[]> =>
		await gated("historyRead", () => {
			const offset = options.offset ?? 0;
			const end = options.limit === undefined ? undefined : offset + options.limit;
			const since = options.since === undefined ? undefined : new Date(options.since).getTime();

			return entries
				.filter((entry) => options.profileId === undefined || entry.profileId === options.profileId)
				.filter((entry) => since === undefined || new Date(entry.watchedAt).getTime() >= since)
				.slice(offset, end)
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
