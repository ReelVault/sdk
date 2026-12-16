import type { MetadataItem } from "../../common/metadata";
import {
	PLUGIN_HISTORY_DEFAULT_LIMIT as HISTORY_DEFAULT_LIMIT,
	PLUGIN_HISTORY_MAX_LIMIT as HISTORY_MAX_LIMIT,
} from "../../common/plugin-runtime-limits";
import type { PluginHistory, PluginHistoryEntry, PluginHistoryStats } from "../../plugin/media-write";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { fail } from "../errors";

/**
 * What the history capability needs from the host: the gated capability check,
 * the stored entries, the simulated request context, and the seeded metadata
 * whose genres feed `topGenres`.
 */
export interface HistoryCapabilityContext {
	gated: <T>(capability: PluginCapabilityName, work: () => T) => Promise<T>;
	entries: readonly PluginHistoryEntry[];
	/** The shared request context (`setRequestContext`); `undefined` simulates a background call. */
	requestContext: () => { profileId?: string | undefined; isPublic?: boolean | undefined } | undefined;
	metadataItems: ReadonlyMap<string, MetadataItem>;
}

/** The production page bounds: default 100, clamped to 1–5000; an unusable limit reads as the default. */
function pageLimit(limit: number | undefined): number {
	const truncated = Math.trunc(limit ?? HISTORY_DEFAULT_LIMIT);

	return Number.isNaN(truncated) ? HISTORY_DEFAULT_LIMIT : Math.min(Math.max(truncated, 1), HISTORY_MAX_LIMIT);
}

/** The production page bounds: a negative or non-finite offset reads as the start of the list. */
function pageOffset(offset: number | undefined): number {
	const requested = offset ?? 0;

	return Number.isFinite(requested) ? Math.max(0, Math.trunc(requested)) : 0;
}

const utf8Encoder = new TextEncoder();

/**
 * Byte comparison of UTF-8 encodings, matching SQLite's BINARY collation
 * (a memcmp over the stored UTF-8 text) for the production `asc(...)`
 * tie-breaks. This is not UTF-16 code-unit order: supplementary-plane
 * characters (UTF-8 lead byte 0xF0…) sort after every BMP character,
 * where their lead surrogates (0xD800–0xDBFF) would sort below U+FFFD.
 */
function compareUtf8Bytes(left: Uint8Array, right: Uint8Array): -1 | 0 | 1 {
	const shared = Math.min(left.length, right.length);
	for (let index = 0; index < shared; index += 1) {
		const leftByte = left[index] ?? 0;
		const rightByte = right[index] ?? 0;
		if (leftByte !== rightByte) return leftByte < rightByte ? -1 : 1;
	}

	if (left.length !== right.length) return left.length < right.length ? -1 : 1;

	return 0;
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

/**
 * The only profile a plugin may read: the one bound to the simulated request,
 * as in production (`plugin.history_context_required` without a profile-bound
 * request — background, public, or no active profile — and
 * `plugin.history_profile_forbidden` for a different profile). The legacy
 * `setRequestProfile` binding sets only `profileId`, which still counts as
 * profile-bound here, exactly as it did before the shared context existed.
 */
function scopedProfileId(
	requested: string | undefined,
	context: { profileId?: string | undefined; isPublic?: boolean | undefined } | undefined,
): string {
	if (context?.profileId === undefined || context.isPublic) {
		fail("forbidden", "plugin.history_context_required", "Plugin history requires a profile-bound request");
	}
	if (requested !== undefined && requested !== context.profileId) {
		fail("forbidden", "plugin.history_profile_forbidden", "Plugin history profile differs from the request profile");
	}

	return context.profileId;
}

export function createHistoryCapability({ gated, entries, requestContext, metadataItems }: HistoryCapabilityContext): PluginHistory {
	const read = async (options: {
		profileId?: string | undefined;
		limit?: number | undefined;
		offset?: number | undefined;
		since?: string | undefined;
	}): Promise<PluginHistoryEntry[]> =>
		await gated("historyRead", () => {
			const profileId = scopedProfileId(options.profileId, requestContext());
			const since = parseSince(options.since);
			const offset = pageOffset(options.offset);
			const limit = pageLimit(options.limit);

			return entries
				.filter((entry) => entry.profileId === profileId)
				.filter((entry) => since === undefined || new Date(entry.watchedAt).getTime() >= since)
				.toSorted((left, right) => new Date(right.watchedAt).getTime() - new Date(left.watchedAt).getTime())
				.slice(offset, offset + limit)
				.map((entry) => structuredClone(entry));
		});
	const stats = async (options?: { profileId?: string | undefined }): Promise<PluginHistoryStats> =>
		await gated("historyRead", () => {
			const profileId = scopedProfileId(options?.profileId, requestContext());
			const counts = new Map<string, number>();
			const genreCounts = new Map<string, number>();
			let totalWatchTime = 0;
			let completedCount = 0;
			for (const entry of entries) {
				if (entry.profileId !== profileId) continue;
				totalWatchTime += entry.position ?? 0;
				if (entry.completed) completedCount += 1;
				counts.set(entry.metadataId, (counts.get(entry.metadataId) ?? 0) + 1);
				// Production joins the genre catalogue through the entry's title; an
				// unseeded title contributes no genres, as a title with no links does there.
				for (const genre of metadataItems.get(entry.metadataId)?.genres ?? []) {
					genreCounts.set(genre.name, (genreCounts.get(genre.name) ?? 0) + 1);
				}
			}
			// Each key is encoded once, before the sort, instead of once per comparison.
			const topMetadataIds = [...counts.entries()]
				.map(([metadataId, count]) => ({ metadataId, count, bytes: utf8Encoder.encode(metadataId) }))
				.toSorted((left, right) => right.count - left.count || compareUtf8Bytes(left.bytes, right.bytes))
				.slice(0, 5)
				.map(({ metadataId, count }) => ({ metadataId, count }));
			const topGenres = [...genreCounts.entries()]
				.map(([genre, count]) => ({ genre, count, bytes: utf8Encoder.encode(genre) }))
				.toSorted((left, right) => right.count - left.count || compareUtf8Bytes(left.bytes, right.bytes))
				.slice(0, 5)
				.map(({ genre, count }) => ({ genre, count }));

			return { totalWatchTime, completedCount, topMetadataIds, topGenres };
		});

	return { read, stats };
}
