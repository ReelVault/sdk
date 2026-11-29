import { describe, expect, test } from "bun:test";
import {
	MetadataFiltersSchema,
	type MetadataGroupBy,
	type MetadataGrouping,
	MetadataGroupingSchema,
	type MetadataItem,
	MetadataSchema,
	MetadataSortingSchema,
} from "@sdk/common";
import { Value } from "@sinclair/typebox/value";
import { t } from "elysia";
import {
	FACET_NAMES,
	type FacetName,
	FacetNameListSchema,
	FacetNameSchema,
	FacetQuerySchema,
	MetadataFacetQuerySchema,
} from "./contract/filters";
import { CatalogGroupSchema, type Page, PageResponseSchema } from "./contract/page";
import { MetadataPlaybackProgressSchema } from "./stream";
import {
	type CreateUserRatingRequest,
	CreateUserRatingSchema,
	type UpdateUserRatingRequest,
	UpdateUserRatingSchema,
	type UserRating,
	UserRatingSchema,
} from "./user-ratings.types";

/**
 * Additive 1.4.0 catalog contracts. New payloads validate and type-check, while
 * responses from older servers (without any of the new fields) stay valid.
 */

const catalogFacetNames: FacetName[] = [
	"genre",
	"decade",
	"library",
	"watched",
	"rating",
	"hasPoster",
	"year",
	"type",
	"status",
	"resolution",
	"subtitleLanguage",
	"audioLanguage",
];

const newFacetNames: readonly FacetName[] = ["resolution", "audioLanguage", "subtitleLanguage"];

const metadataRow = {
	id: "meta-1",
	stableKey: "movie:meta-1",
	primaryProviderId: null,
	title: "Blade Runner",
	sortTitle: null,
	numberingMode: null,
	originalTitle: null,
	overview: null,
	tagline: null,
	type: "movie" as const,
	status: null,
	contentRating: "R",
	releaseDate: "1982-06-25",
	originCountry: null,
	budget: null,
	revenue: null,
	popularity: 12.5,
	matchScore: null,
	hasMissingTranslation: false,
	createdAt: new Date("2026-01-01T00:00:00.000Z"),
	updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const { contentRating: _rating, ...legacyMetadataRow } = metadataRow;

const itemWithRating: MetadataItem = {
	id: "meta-1",
	type: "movie",
	title: "Blade Runner",
	releaseDate: "1982-06-25",
	contentRating: "R",
	externalIds: [],
};
const legacyItem: MetadataItem = {
	id: "meta-2",
	type: "tv_show",
	title: "Legacy Show",
	releaseDate: "1990-01-01",
	externalIds: [],
};
const nullRating: MetadataItem["contentRating"] = null;

const ratedRow: UserRating = {
	id: "rating-1",
	profileId: "profile-1",
	metadataId: "meta-1",
	rating: 2,
	ratingValue: 8.5,
	createdAt: new Date("2026-01-01T00:00:00.000Z"),
	updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};
const { ratingValue: _value, ...legacyFields } = ratedRow;
const legacyRatedRow: UserRating = legacyFields;

const progressWithRating = {
	status: "watched" as const,
	progress: null,
	ratingValue: 7.25,
	fileProgress: {},
	completedEpisodes: 0,
	totalEpisodes: 0,
	episodes: {},
};
const { ratingValue: _progressValue, ...legacyProgress } = progressWithRating;

const groupedPage: Page<{ id: string }> = {
	data: [{ id: "meta-1" }],
	page: 1,
	limit: 10,
	total: 2,
	totalPages: 1,
	hasMore: false,
	groups: [
		{ key: "1990", label: "1990s", count: 2 },
		{ key: "unknown", label: "Unknown", count: 0 },
	],
};
const legacyPage: Page<{ id: string }> = {
	data: [{ id: "meta-1" }],
	page: 1,
	limit: 10,
	total: 1,
	totalPages: 1,
	hasMore: false,
};

describe("catalog facet names", () => {
	test("the literal union and its runtime schema carry the stream-derived facets", () => {
		expect(catalogFacetNames).toHaveLength(12);
		expect(FACET_NAMES.join(",")).toBe(catalogFacetNames.join(","));
		for (const name of newFacetNames) {
			expect(Value.Check(FacetNameSchema, name)).toBe(true);
			expect(catalogFacetNames).toContain(name);
		}
		expect(Value.Check(FacetNameSchema, "not-a-facet")).toBe(false);
	});

	test("facet query values accept single names, repeated names and a comma list", () => {
		expect(Value.Check(FacetNameListSchema, newFacetNames)).toBe(true);
		expect(Value.Check(FacetNameListSchema, "resolution,audioLanguage,subtitleLanguage")).toBe(true);
		expect(Value.Check(FacetNameListSchema, "resolution,not-a-facet")).toBe(false);
		expect(Value.Check(FacetQuerySchema, { facets: newFacetNames })).toBe(true);
		expect(Value.Check(MetadataFacetQuerySchema, { facets: newFacetNames })).toBe(true);
		expect(Value.Check(MetadataFacetQuerySchema, {})).toBe(true);
		expect(Value.Check(MetadataFacetQuerySchema, { facets: ["unknown"] })).toBe(false);
	});
});

describe("metadata grouping query and page groups", () => {
	const groupedSort: MetadataGrouping = { groupBy: "decade", foldersFirst: true, unwatchedFirst: true };
	const groupBy: MetadataGroupBy = "genre";

	test("grouping modifiers validate as part of the metadata sort query", () => {
		expect(Value.Check(MetadataGroupingSchema, groupedSort)).toBe(true);
		expect(Value.Check(MetadataFiltersSchema, groupedSort)).toBe(true);
		expect(Value.Check(MetadataSortingSchema, { ...groupedSort, sortBy: "title", sortOrder: "asc" })).toBe(true);
		expect(Value.Check(MetadataSortingSchema, { groupBy: "none", foldersFirst: false, unwatchedFirst: false })).toBe(true);
		expect(Value.Check(MetadataSortingSchema, { groupBy: "year" })).toBe(false);
		expect(groupBy).toBe("genre");
	});

	test("a page literal carries whole-result groups and legacy pages stay valid", () => {
		const pageSchema = PageResponseSchema(t.Object({ id: t.String() }));
		expect(Value.Check(pageSchema, groupedPage)).toBe(true);
		expect(Value.Check(pageSchema, legacyPage)).toBe(true);
		expect(Value.Check(CatalogGroupSchema, groupedPage.groups?.[0])).toBe(true);
		expect(Value.Check(CatalogGroupSchema, { key: "1990", label: "1990s", count: -1 })).toBe(false);
		expect(Value.Check(CatalogGroupSchema, { key: "1990", count: 2 })).toBe(false);
	});
});

describe("content rating in metadata DTOs", () => {
	test("the entity and plugin item accept a rating or null, and omit it for older servers", () => {
		expect(Value.Check(MetadataSchema, metadataRow)).toBe(true);
		expect(Value.Check(MetadataSchema, legacyMetadataRow)).toBe(true);
		expect(itemWithRating.contentRating).toBe("R");
		expect(legacyItem.contentRating).toBeUndefined();
		expect(nullRating).toBeNull();
	});
});

describe("ratingValue boundaries", () => {
	test("create and update bodies accept the 0–10 scale, null and omission", () => {
		for (const ratingValue of [0, 3.99, 7, 10, null]) {
			const create: CreateUserRatingRequest = { metadataId: "meta-1", ratingValue };
			const update: UpdateUserRatingRequest = { ratingValue };
			expect(Value.Check(CreateUserRatingSchema, create)).toBe(true);
			expect(Value.Check(UpdateUserRatingSchema, update)).toBe(true);
		}
		expect(Value.Check(CreateUserRatingSchema, { metadataId: "meta-1" })).toBe(true);
		expect(Value.Check(UpdateUserRatingSchema, {})).toBe(true);
		expect(Value.Check(CreateUserRatingSchema, { metadataId: "meta-1", rating: 1, ratingValue: 5.5 })).toBe(true);
	});

	test("out-of-range values and a missing metadata id are refused", () => {
		expect(Value.Check(CreateUserRatingSchema, { metadataId: "meta-1", ratingValue: -0.01 })).toBe(false);
		expect(Value.Check(CreateUserRatingSchema, { metadataId: "meta-1", ratingValue: 10.01 })).toBe(false);
		expect(Value.Check(UpdateUserRatingSchema, { ratingValue: 11 })).toBe(false);
		expect(Value.Check(UpdateUserRatingSchema, { ratingValue: -1 })).toBe(false);
		expect(Value.Check(CreateUserRatingSchema, { ratingValue: 5 })).toBe(false);
		expect(Value.Check(CreateUserRatingSchema, { metadataId: "meta-1", rating: 3 })).toBe(false);
	});

	test("rating DTOs and metadata state read the value, and legacy rows remain valid", () => {
		expect(Value.Check(UserRatingSchema, ratedRow)).toBe(true);
		expect(Value.Check(UserRatingSchema, legacyRatedRow)).toBe(true);
		expect(Value.Check(UserRatingSchema, { ...ratedRow, ratingValue: 10.1 })).toBe(false);
		expect(Value.Check(MetadataPlaybackProgressSchema, progressWithRating)).toBe(true);
		expect(Value.Check(MetadataPlaybackProgressSchema, legacyProgress)).toBe(true);
		expect(ratedRow.ratingValue).toBe(8.5);
		expect(legacyRatedRow.ratingValue).toBeUndefined();
	});
});
