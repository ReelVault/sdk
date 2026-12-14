import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
	DiscoverCardSchema,
	RandomPickSchema,
	Top10QuerySchema,
	Top10ResponseSchema,
	UpcomingPageSchema,
	UpcomingQuerySchema,
} from "./discover.types";
import { CreateLibrarySchema, LibraryTypeSchema } from "./library.types";
import {
	MediaChapterListSchema,
	MediaChaptersResponseSchema,
	SegmentDecisionViewSchema,
	SegmentModesSchema,
	SubtitleDelayFieldSchema,
	UpdateMediaFilePreferencesBodySchema,
} from "./media-chapters";

const card = {
	id: "ep-1",
	type: "episode",
	title: "Pilot",
	subtitle: "Solaris",
	imagePath: "/images/poster.jpg",
	year: 1972,
	airDate: "1972-05-14",
	seasonNumber: 1,
	episodeNumber: 1,
	absoluteNumber: 1,
	available: true,
};

const metadata = {
	id: "meta-1",
	stableKey: "tmdb:123",
	primaryProviderId: "tmdb",
	title: "Solaris",
	sortTitle: null,
	numberingMode: null,
	originalTitle: null,
	overview: null,
	tagline: null,
	type: "movie",
	status: null,
	contentRating: null,
	releaseDate: "1972-05-14",
	runtimeSeconds: null,
	originCountry: null,
	budget: null,
	revenue: null,
	popularity: 0,
	matchScore: null,
	hasMissingTranslation: false,
	createdAt: "2026-11-29T00:00:00.000Z",
	updatedAt: "2026-11-29T00:00:00.000Z",
	collections: [],
	companies: [],
	genres: [],
	keywords: [],
	cast: [],
	crew: [],
	images: [],
	rating: { avgScore: 0, scores: [] },
	providers: [],
	lockedFields: [],
	latestMediaCreatedAt: null,
	newContent: "title",
};

describe("discover contracts", () => {
	test("cards, upcoming pages and random picks keep the server shape", () => {
		expect(Value.Check(DiscoverCardSchema, card)).toBe(true);
		expect(Value.Check(DiscoverCardSchema, { ...card, type: "show" })).toBe(false);
		expect(Value.Check(UpcomingPageSchema, { page: 1, limit: 20, total: 1, totalPages: 1, hasMore: false, data: [card] })).toBe(true);
		expect(Value.Check(RandomPickSchema, { ...card, reason: "unwatched", source: "library" })).toBe(true);
		expect(Value.Check(RandomPickSchema, { ...card, reason: "popular", source: "library" })).toBe(false);
	});

	test("upcoming dates are UTC date-only strings", () => {
		expect(Value.Check(UpcomingQuerySchema, { from: "2026-11-01", to: "2026-11-30", type: "any", limit: 20 })).toBe(true);
		expect(Value.Check(UpcomingQuerySchema, { from: "2026-11-01T00:00:00Z" })).toBe(false);
		expect(Value.Check(UpcomingQuerySchema, { libraryId: "" })).toBe(false);
	});

	test("top 10 ranks metadata cards and carries ISO date strings", () => {
		const response = {
			window: "week",
			since: "2026-11-22T00:00:00.000Z",
			generatedAt: "2026-11-29T00:00:00.000Z",
			items: [{ rank: 1, plays: 42, metadata }],
		};
		expect(Value.Check(Top10ResponseSchema, response)).toBe(true);
		expect(Value.Check(Top10ResponseSchema, { ...response, since: 1764384000000 })).toBe(false);
		expect(Value.Check(Top10ResponseSchema, { ...response, items: [{ rank: 0, plays: 42, metadata }] })).toBe(false);
	});

	test("top 10 clamps its limit and refuses unknown windows or types", () => {
		expect(Value.Decode(Top10QuerySchema, { limit: 1 })).toEqual({ limit: 1 });
		expect(Value.Decode(Top10QuerySchema, {})).toEqual({});
		expect(Value.Check(Top10QuerySchema, { window: "year" })).toBe(false);
		expect(Value.Check(Top10QuerySchema, { type: "episode" })).toBe(false);
	});
});

describe("playback view extras", () => {
	const chapter = { id: "ch-1", title: null, startSeconds: 1.5, endSeconds: 10, index: 0 };

	test("chapter lists are bounded and optional on the playback view", () => {
		expect(Value.Check(MediaChapterListSchema, [chapter])).toBe(true);
		expect(Value.Check(MediaChaptersResponseSchema, {})).toBe(true);
		expect(Value.Check(MediaChaptersResponseSchema, { chapters: [chapter] })).toBe(true);
		expect(Value.Check(MediaChapterListSchema, [{ ...chapter, startSeconds: -1 }])).toBe(false);
	});

	test("subtitle delay is a bounded millisecond integer", () => {
		expect(Value.Check(UpdateMediaFilePreferencesBodySchema, { subtitleDelayMs: -10_000 })).toBe(true);
		expect(Value.Check(SubtitleDelayFieldSchema, { subtitleDelayMs: 10_000 })).toBe(true);
		expect(Value.Check(UpdateMediaFilePreferencesBodySchema, { subtitleDelayMs: 10_001 })).toBe(false);
	});

	test("segment decisions carry a known mode and offer flags", () => {
		const modes = { intro: "auto", credits: "never", recap: "ask", preview: "auto", chapter: "auto", highlight: "auto" };
		expect(Value.Check(SegmentModesSchema, modes)).toBe(true);
		expect(
			Value.Check(SegmentDecisionViewSchema, {
				segments: [{ markerId: "marker-1", type: "intro", mode: "auto", autoSkip: true, offer: false }],
				segmentModes: modes,
			}),
		).toBe(true);
		expect(Value.Check(SegmentDecisionViewSchema, { segments: [], segmentModes: { ...modes, intro: "skip" } })).toBe(false);
	});
});

describe("library contracts", () => {
	test("local videos are a first-class library type with a bounded scan timeout", () => {
		expect(Value.Check(LibraryTypeSchema, "local_videos")).toBe(true);
		expect(
			Value.Check(CreateLibrarySchema, {
				name: "Home videos",
				type: "local_videos",
				paths: [{ path: "/media/home" }],
				scanTimeoutMinutes: 1440,
			}),
		).toBe(true);
		expect(
			Value.Check(CreateLibrarySchema, {
				name: "Home videos",
				type: "local_videos",
				paths: [{ path: "/media/home" }],
				scanTimeoutMinutes: null,
			}),
		).toBe(true);
		expect(
			Value.Check(CreateLibrarySchema, {
				name: "Home videos",
				type: "local_videos",
				paths: [{ path: "/media/home" }],
				scanTimeoutMinutes: 1441,
			}),
		).toBe(false);
	});
});
