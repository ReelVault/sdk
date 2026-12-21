import { describe, expect, expectTypeOf, test } from "bun:test";

import type { TLiteral } from "@sinclair/typebox";

import { CollectionSchema } from "./collection.types";
import { CompanySchema } from "./companies.types";
import { EpisodeSchema } from "./episode.types";
import { GenreSchema } from "./genre.types";
import { ImageSchema } from "./image.types";
import * as common from "./index";
import { KeywordSchema } from "./keyword.types";
import { LibraryPathSchema, LibrarySchema } from "./library.types";
import { MediaFileSchema, MediaFileWithRelationSchema } from "./media-file.types";
import { MetadataSchema } from "./metadata.types";
import { MovieSchema } from "./movie.types";
import { NotificationSchema } from "./notification.types";
import { PersonSchema } from "./people.types";
import { ProfileSchema } from "./profile.types";
import { type ProviderEntityType, providerEntityTypes, ProviderEntityTypeSchema, ProviderSchema } from "./provider-entity.types";
import { SeasonSchema } from "./season.types";
import { SessionSchema } from "./session.types";
import { SubtitleEntitySchema } from "./subtitle-entity.types";
import { UserRatingSchema } from "./user-ratings.types";
import { UserSchema } from "./user.types";
import { WatchedHistorySchema } from "./watched-history.types";

/**
 * Every exported entity schema carries a `$id` equal to its type's name, so
 * the server's OpenAPI generation deduplicates each entity behind one `$ref`.
 * Parameterized generic factories (`PageResponseSchema`,
 * `RelationPageSchema` and kin) are excluded:
 * each call builds a schema for a concrete item type, so there is no single
 * type name for one `$id` to carry. The one internal `EntitySchema` — the
 * library embedded in a media file — is not exported; it carries its own
 * name so it cannot collide with `Library`.
 */
const exportedEntities: Array<[string, { $id?: string | undefined }]> = [
	["Metadata", MetadataSchema],
	["MediaFile", MediaFileSchema],
	["Library", LibrarySchema],
	["LibraryPath", LibraryPathSchema],
	["Genre", GenreSchema],
	["Image", ImageSchema],
	["Provider", ProviderSchema],
	["Keyword", KeywordSchema],
	["Profile", ProfileSchema],
	["Movie", MovieSchema],
	["Person", PersonSchema],
	["Collection", CollectionSchema],
	["Company", CompanySchema],
	["Season", SeasonSchema],
	["Episode", EpisodeSchema],
	["Notification", NotificationSchema],
	["WatchedHistory", WatchedHistorySchema],
	["Session", SessionSchema],
	["SubtitleEntity", SubtitleEntitySchema],
	["User", UserSchema],
	["UserRating", UserRatingSchema],
];

describe("entity schema $id", () => {
	test("each exported entity $id equals its type name", () => {
		expect(exportedEntities.map(([name, schema]) => [name, schema.$id])).toEqual(exportedEntities.map(([name]) => [name, name]));
	});

	test("entity $id values are unique, including the internal media-file library", () => {
		const ids = [...exportedEntities.map(([, schema]) => schema.$id), MediaFileWithRelationSchema.properties.library.$id];

		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toContain("MediaFileLibrary");
		expect(ids.filter((id) => id === "Library")).toHaveLength(1);
	});
});

/**
 * Scan-complete guard for the `$id` rule beyond entities: every exported
 * `*Schema` constant of the `common` barrel must carry a `$id`, unless it is
 * on this explicit exclusion list, grouped by why it cannot:
 *
 * - parameterized factories are functions — each call builds a schema for a
 *   concrete item/value type, so no single type name exists for one `$id`;
 * - factory instances are the objects those factories return for one concrete
 *   type (paging envelopes, enum filters), which inherit the factory result
 *   as-is;
 * - property projections re-export an entity's inner property schema by
 *   reference, so a `$id` there would rename the entity's own property.
 *
 * `BoundedInteger` is likewise a parameterized factory (a function returning
 * a bounded integer for a range), asserted below; it is not a schema
 * constant, so the `*Schema` scan does not see it.
 */
const excludedSchemas = new Map<string, string>([
	// Parameterized factories (functions).
	["PageResponseSchema", "factory function: one instance per item type"],
	["RelationPageSchema", "factory function: one instance per item type"],
	["EnumFilterSchema", "factory function: one union per value list"],
	["EnumListSchema", "factory function: one union per value list"],
	["ExcludeQuerySchema", "factory function: one instance per excluded key set"],
	["ListQuerySchema", "factory function: one instance per filter/sort combination"],
	["EntitySchema", "factory function: one instance per entity shape"],
	// Factory instances (paging envelopes and enum filters).
	["ActiveSessionsResponseSchema", "PageResponseSchema instance"],
	["AdminUserSessionsPageSchema", "PageResponseSchema instance"],
	["PlaylistPageSchema", "PageResponseSchema instance"],
	["RegistrationInvitesPageSchema", "PageResponseSchema instance"],
	["UniversalSearchResponseSchema", "PageResponseSchema instance"],
	["UpcomingPageSchema", "PageResponseSchema instance"],
	["FacetNameSchema", "EnumFilterSchema instance"],
	["FacetNameListSchema", "EnumListSchema instance"],
	["MetadataResolutionFilterSchema", "EnumFilterSchema instance"],
	["SearchResultTypeSchema", "EnumFilterSchema instance"],
	// Property projections of an entity's inner schema.
	["EpisodeTypeSchema", "EpisodeSchema property projection, shared by reference"],
	["MetadataTypeSchema", "MetadataSchema property projection; carries the same CatalogMediaType $id as its source"],
	["PersonGenderSchema", "PersonSchema property projection, shared by reference"],
]);

function isSchemaObject(value: unknown): value is { $id?: string | undefined } {
	return typeof value === "object" && value !== null;
}

describe("common schema $id completeness", () => {
	test("every exported *Schema of the common barrel carries a $id or is an explicitly excluded factory", () => {
		const exported = Object.entries(common).filter(([name]) => name.endsWith("Schema"));
		const missing: string[] = [];

		for (const [name, value] of exported) {
			if (excludedSchemas.has(name)) continue;
			if (!isSchemaObject(value) || typeof value.$id !== "string" || value.$id.length === 0) missing.push(name);
		}

		expect(missing).toEqual([]);
		for (const name of excludedSchemas.keys()) expect(common).toHaveProperty(name);
	});

	test("the $id values of the non-excluded common schemas are unique", () => {
		// Distinct objects first: two export names can share one schema object,
		// which is one $id definition, not a duplicate.
		const distinct = new Set<{ $id?: string | undefined }>();
		for (const [name, value] of Object.entries(common)) {
			if (name.endsWith("Schema") && !excludedSchemas.has(name) && isSchemaObject(value)) distinct.add(value);
		}
		const ids = [...distinct].map((schema) => schema.$id).filter((id) => typeof id === "string");

		expect(ids.length).toBeGreaterThan(0);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test("BoundedInteger is a parameterized factory, not a schema constant", () => {
		expect(typeof common.BoundedInteger).toBe("function");
		expect(common.BoundedInteger(1, 5, 3)).toMatchObject({ anyOf: expect.any(Array) });
	});

	test("ProviderEntityTypeSchema is a literal tuple union matching the runtime vocabulary", () => {
		const literalValues = (schema: { anyOf: Array<{ const: string }> }): string[] => schema.anyOf.map((entry) => entry.const);
		type LiteralTuple<Values extends ReadonlyArray<string | number>> = {
			-readonly [Index in keyof Values]: Values[Index] extends string | number ? TLiteral<Values[Index]> : never;
		};

		expect(literalValues(ProviderEntityTypeSchema)).toEqual([...providerEntityTypes]);
		expectTypeOf<typeof ProviderEntityTypeSchema.static>().toEqualTypeOf<ProviderEntityType>();
		expectTypeOf<(typeof ProviderEntityTypeSchema)["anyOf"]>().toEqualTypeOf<LiteralTuple<typeof providerEntityTypes>>();
	});
});
