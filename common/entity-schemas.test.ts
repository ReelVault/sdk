import { describe, expect, test } from "bun:test";
import { CollectionSchema } from "./collection.types";
import { CompanySchema } from "./companies.types";
import { EpisodeSchema } from "./episode.types";
import { GenreSchema } from "./genre.types";
import { ImageSchema } from "./image.types";
import { KeywordSchema } from "./keyword.types";
import { LibraryPathSchema, LibrarySchema } from "./library.types";
import { MediaFileSchema, MediaFileWithRelationSchema } from "./media-file.types";
import { MetadataSchema } from "./metadata.types";
import { MovieSchema } from "./movie.types";
import { NotificationSchema } from "./notification.types";
import { PersonSchema } from "./people.types";
import { ProfileSchema } from "./profile.types";
import { ProviderSchema } from "./provider-entity.types";
import { SeasonSchema } from "./season.types";
import { SessionSchema } from "./session.types";
import { SubtitleEntitySchema } from "./subtitle-entity.types";
import { UserSchema } from "./user.types";
import { UserRatingSchema } from "./user-ratings.types";
import { WatchedHistorySchema } from "./watched-history.types";
import { WatchlistSchema } from "./watchlist.types";

/**
 * Every exported entity schema carries a `$id` equal to its type's name, so
 * the server's OpenAPI generation deduplicates each entity behind one `$ref`.
 * Parameterized generic factories (`PageResponseSchema`,
 * `PaginatedResponseSchema`, `ProjectedResponseSchema` and kin) are excluded:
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
	["Watchlist", WatchlistSchema],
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
