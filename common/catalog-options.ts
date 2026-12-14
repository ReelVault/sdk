import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/**
 * One selectable value returned by `GET /metadata/filter-options`.
 * `value` is the opaque query value sent back as a filter; `label` is optional
 * display text and `count` is the global title count for that value.
 */
export const CatalogFilterOptionSchema = t.Object(
	{
		value: t.String({ minLength: 1 }),
		label: t.Optional(t.String()),
		count: t.Optional(t.Integer({ minimum: 0 })),
	},
	{ $id: "CatalogFilterOption" },
);

export type CatalogFilterOption = typeof CatalogFilterOptionSchema.static;

/** A library entry in the options payload: identity, display name and title count. */
export const CatalogFilterLibraryOptionSchema = t.Object(
	{
		id: t.String({ minLength: 1 }),
		name: t.String(),
		count: t.Integer({ minimum: 0 }),
	},
	{ $id: "CatalogFilterLibraryOption" },
);

export type CatalogFilterLibraryOption = typeof CatalogFilterLibraryOptionSchema.static;
export const CatalogFilterOptionsYearsSchema = t.Object(
	{
		min: t.Integer(),
		max: t.Integer(),
	},
	{ $id: "CatalogFilterOptionsYears" },
);

export type CatalogFilterOptionsYears = typeof CatalogFilterOptionsYearsSchema.static;

export const CatalogFilterOptionsRatingsSchema = t.Object(
	{
		min: t.Number(),
		max: t.Number(),
	},
	{ $id: "CatalogFilterOptionsRatings" },
);

export type CatalogFilterOptionsRatings = typeof CatalogFilterOptionsRatingsSchema.static;

/**
 * Server-driven values for the catalog filters. All arrays are plain values
 * (not facet buckets from a single query) and counts are global, so the client
 * never needs a full-list fetch to build its filters. `updatedAt` marks when
 * the values were computed, so a client can cache the payload between scans.
 */
export const CatalogFilterOptionsSchema = t.Object(
	{
		genres: t.Array(CatalogFilterOptionSchema),
		libraries: t.Array(CatalogFilterLibraryOptionSchema),
		years: CatalogFilterOptionsYearsSchema,
		decades: t.Array(t.Integer()),
		resolutions: t.Array(CatalogFilterOptionSchema),
		hdr: t.Array(CatalogFilterOptionSchema),
		videoCodecs: t.Array(CatalogFilterOptionSchema),
		audioCodecs: t.Array(CatalogFilterOptionSchema),
		audioLanguages: t.Array(CatalogFilterOptionSchema),
		subtitleLanguages: t.Array(CatalogFilterOptionSchema),
		statuses: t.Array(CatalogFilterOptionSchema),
		ratings: CatalogFilterOptionsRatingsSchema,
		updatedAt: WireTimestamp,
	},
	{ $id: "CatalogFilterOptions" },
);

export type CatalogFilterOptions = typeof CatalogFilterOptionsSchema.static;

/** One block of `CatalogFilterOptions` that a caller can ask for on its own. */
export const CatalogFilterOptionGroupSchema = t.Union(
	[
		t.Literal("genres"),
		t.Literal("libraries"),
		t.Literal("years"),
		t.Literal("decades"),
		t.Literal("resolutions"),
		t.Literal("hdr"),
		t.Literal("videoCodecs"),
		t.Literal("audioCodecs"),
		t.Literal("audioLanguages"),
		t.Literal("subtitleLanguages"),
		t.Literal("statuses"),
		t.Literal("ratings"),
		t.Literal("updatedAt"),
	],
	{ $id: "CatalogFilterOptionGroup" },
);

export type CatalogFilterOptionGroup = typeof CatalogFilterOptionGroupSchema.static;

/** Blocks to return from `GET /metadata/filter-options`; absent means every block. */
export const CatalogFilterOptionsQuerySchema = t.Object(
	{
		groups: t.Optional(t.Array(CatalogFilterOptionGroupSchema, { minItems: 1 })),
	},
	{ $id: "CatalogFilterOptionsQuery" },
);

export type CatalogFilterOptionsQuery = typeof CatalogFilterOptionsQuerySchema.static;
