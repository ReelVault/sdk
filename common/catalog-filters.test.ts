import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type MetadataResolutionFilter, MetadataResolutionFilterSchema } from "./contract/filters";
import {
	MetadataResolutionFilterSchema as BarrelResolutionFilterSchema,
	WatchedHistoryFiltersSchema as BarrelWatchedHistoryFiltersSchema,
} from "./index";
import type { MediaFileFilters } from "./media-file.types";
import { MediaFileFiltersSchema, MediaFileSortingSchema } from "./media-file.types";
import type { MetadataFilters } from "./metadata.types";
import { MetadataFiltersSchema, MetadataSortingSchema } from "./metadata.types";
import { WatchedHistoryFiltersSchema, WatchedHistorySortingSchema } from "./watched-history.types";
import type { WatchlistSorting } from "./watchlist.types";
import { WatchlistFiltersSchema, WatchlistSortingSchema } from "./watchlist.types";

/**
 * The 1.4.0 catalog query contract. Every new key is checked both by `Value.Check`
 * and, where it changes a public type, by assigning a fully populated literal to
 * that type so a missing field fails `check-types`.
 */

const iso = "2026-01-01T00:00:00.000Z";

describe("metadata filters added for 1.4.0", () => {
	const allFilters: MetadataFilters = {
		q: "blade runner",
		decade: 1980,
		releaseDateFrom: iso,
		releaseDateTo: iso,
		addedFrom: iso,
		addedTo: iso,
		hasPoster: "true",
		available: false,
		watchlist: "false",
		originCountry: "us,jp",
		statuses: "Ended,Returning Series",
		genreMode: "all",
		excludeGenreIds: "18,80",
		ratingFrom: 7,
		ratingTo: 9.5,
		runtimeFrom: 80,
		runtimeTo: 180,
		lastWatchedFrom: iso,
		lastWatchedTo: iso,
		resolution: "1080p",
		audioLanguage: "en",
		subtitleLanguage: "de",
	};

	test("the public type and the schema carry the same new keys", () => {
		expect(Value.Check(MetadataFiltersSchema, allFilters)).toBe(true);
	});

	test("booleans accept real values and only the two query literals", () => {
		expect(Value.Check(MetadataFiltersSchema, { hasPoster: true, available: "false", watchlist: "true" })).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { hasPoster: "yes" })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { available: "1" })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { watchlist: null })).toBe(false);
	});

	test("the resolution contract is exported from the common barrel", () => {
		expect(BarrelResolutionFilterSchema).toBe(MetadataResolutionFilterSchema);
	});

	test("resolution accepts each facet bucket and refuses any other bucket", () => {
		const buckets: readonly MetadataResolutionFilter[] = ["480p", "720p", "1080p", "2160p", "other"];
		for (const resolution of buckets) {
			expect(Value.Check(MetadataFiltersSchema, { resolution })).toBe(true);
		}
		expect(Value.Check(MetadataFiltersSchema, { resolution: "480" })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { resolution: "1440p" })).toBe(false);
	});

	test("language filters take string codes and legacy queries stay valid", () => {
		expect(Value.Check(MetadataFiltersSchema, { audioLanguage: "en", subtitleLanguage: "de" })).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { audioLanguage: 42 })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { subtitleLanguage: null })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, {})).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { q: "blade runner", type: "movie", decade: 1980 })).toBe(true);
	});

	test("multi-value text and genre mode keep their comma-separated and enum shapes", () => {
		expect(Value.Check(MetadataFiltersSchema, { statuses: "Ended,Returning Series", originCountry: "us,jp" })).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { excludeGenreIds: "18,80", genreMode: "any" })).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { genreMode: "none" })).toBe(false);
	});

	test("search text, decades, dates and numeric ranges are bounded", () => {
		expect(Value.Check(MetadataFiltersSchema, { q: "x".repeat(200) })).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { q: "x".repeat(201) })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { decade: 1990 })).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, { decade: 1990.5 })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { releaseDateFrom: "yesterday" })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { lastWatchedTo: 1767225600000 })).toBe(false);
		expect(Value.Check(MetadataFiltersSchema, { ratingFrom: 8, runtimeTo: 200 })).toBe(true);
	});

	test("sorting adds the four new keys without losing the old ones", () => {
		for (const sortBy of [
			"title",
			"sortTitle",
			"releaseDate",
			"budget",
			"revenue",
			"popularity",
			"matchScore",
			"createdAt",
			"updatedAt",
			"recentlyAdded",
			"collectionOrder",
			"castOrder",
			"rating",
			"runtime",
			"addedAt",
			"lastWatchedAt",
		]) {
			expect(Value.Check(MetadataSortingSchema, { sortBy })).toBe(true);
		}
		expect(Value.Check(MetadataSortingSchema, { sortBy: "unknown" })).toBe(false);
	});
});

describe("media file filters added for 1.4.0", () => {
	const allFilters: MediaFileFilters = {
		q: "mkv",
		available: "true",
		sizeFrom: 1_000_000,
		sizeTo: 9_000_000,
		durationFrom: 60,
		durationTo: 180,
		bitrateFrom: 1_000,
		bitrateTo: 20_000,
		formatName: "matroska",
		isDefault: "false",
		isEnabled: true,
		addedFrom: iso,
		addedTo: iso,
		resolution: "2160p",
		hdr: "hdr10",
		videoCodec: "hevc",
		audioCodec: "aac",
		audioLanguage: "en",
		subtitleLanguage: "de",
	};

	test("the public type and the schema carry the same new keys", () => {
		expect(Value.Check(MediaFileFiltersSchema, allFilters)).toBe(true);
	});

	test("booleans accept real values and only the two query literals", () => {
		expect(Value.Check(MediaFileFiltersSchema, { available: false, isDefault: "true", isEnabled: "false" })).toBe(true);
		expect(Value.Check(MediaFileFiltersSchema, { available: "yes" })).toBe(false);
		expect(Value.Check(MediaFileFiltersSchema, { isDefault: "0" })).toBe(false);
	});

	test("search, technical strings and numeric bounds are typed as declared", () => {
		expect(Value.Check(MediaFileFiltersSchema, { q: "x".repeat(200) })).toBe(true);
		expect(Value.Check(MediaFileFiltersSchema, { q: "x".repeat(201) })).toBe(false);
		expect(Value.Check(MediaFileFiltersSchema, { resolution: "1080p", hdr: "none", videoCodec: "h264" })).toBe(true);
		expect(Value.Check(MediaFileFiltersSchema, { audioCodec: "eac3", audioLanguage: "en", subtitleLanguage: "en,de" })).toBe(true);
		expect(Value.Check(MediaFileFiltersSchema, { sizeFrom: 10, durationTo: 20, bitrateFrom: 30 })).toBe(true);
		expect(Value.Check(MediaFileFiltersSchema, { addedFrom: "yesterday" })).toBe(false);
		expect(Value.Check(MediaFileFiltersSchema, { durationFrom: "long" })).toBe(false);
	});

	test("sorting adds duration, bitRate and resolution without losing the old ones", () => {
		for (const sortBy of ["fileName", "filePath", "size", "createdAt", "updatedAt", "duration", "bitRate", "resolution"]) {
			expect(Value.Check(MediaFileSortingSchema, { sortBy })).toBe(true);
		}
		expect(Value.Check(MediaFileSortingSchema, { sortBy: "unknown" })).toBe(false);
	});
});

describe("watchlist filters added for 1.4.0", () => {
	test("search, type, id lists, years and the watched boolean are accepted", () => {
		expect(
			Value.Check(WatchlistFiltersSchema, {
				profileId: "profile-1",
				metadataId: "meta-1",
				q: "blade runner",
				type: "movie",
				libraryIds: "lib-1,lib-2",
				genreIds: "18,80",
				yearFrom: 1980,
				yearTo: 1990,
				watched: "false",
			}),
		).toBe(true);
		expect(Value.Check(WatchlistFiltersSchema, { type: "tv_show", watched: true })).toBe(true);
	});

	test("unknown types, over-long search and non-boolean watched values are refused", () => {
		expect(Value.Check(WatchlistFiltersSchema, { type: "documentary" })).toBe(false);
		expect(Value.Check(WatchlistFiltersSchema, { watched: "yes" })).toBe(false);
		expect(Value.Check(WatchlistFiltersSchema, { q: "x".repeat(201) })).toBe(false);
	});
});

describe("watchlist sorting added for 1.4.0", () => {
	const allSorting: WatchlistSorting = { sortBy: "title", sortOrder: "desc" };

	test("the public type and the schema carry a fully populated sorting query", () => {
		expect(Value.Check(WatchlistSortingSchema, allSorting)).toBe(true);
	});

	test("old and new sort keys are accepted and assignable to the public type", () => {
		for (const sortBy of ["createdAt", "updatedAt", "title", "year", "releaseDate"] as const) {
			expect(Value.Check(WatchlistSortingSchema, { sortBy })).toBe(true);

			const literal: WatchlistSorting["sortBy"] = sortBy;

			expect(literal).toBe(sortBy);
		}
	});

	test("an unknown sort key is refused", () => {
		expect(Value.Check(WatchlistSortingSchema, { sortBy: "unknown" })).toBe(false);
	});
});

describe("watched history filters added for 1.4.0", () => {
	test("search, scoped ids, type, completed and watch-time bounds are accepted", () => {
		expect(
			Value.Check(WatchedHistoryFiltersSchema, {
				q: "blade runner",
				metadataId: "meta-1",
				libraryId: "lib-1",
				type: "movie",
				completed: "true",
				watchedAtFrom: iso,
				watchedAtTo: iso,
			}),
		).toBe(true);
		expect(Value.Check(WatchedHistoryFiltersSchema, { type: "tv_show", completed: false })).toBe(true);
	});

	test("invalid booleans, types and dates are refused", () => {
		expect(Value.Check(WatchedHistoryFiltersSchema, { completed: "yes" })).toBe(false);
		expect(Value.Check(WatchedHistoryFiltersSchema, { type: "show" })).toBe(false);
		expect(Value.Check(WatchedHistoryFiltersSchema, { watchedAtFrom: "yesterday" })).toBe(false);
		expect(Value.Check(WatchedHistoryFiltersSchema, { q: "x".repeat(201) })).toBe(false);
	});

	test("the schema is exported from the common barrel and sorting is unchanged", () => {
		expect(BarrelWatchedHistoryFiltersSchema).toBe(WatchedHistoryFiltersSchema);
		expect(Value.Check(WatchedHistorySortingSchema, { sortBy: "watchedAt" })).toBe(true);
		expect(Value.Check(WatchedHistorySortingSchema, { sortBy: "createdAt" })).toBe(true);
		expect(Value.Check(WatchedHistorySortingSchema, { sortBy: "rating" })).toBe(false);
	});
});
