import { describe, expect, expectTypeOf, test } from "bun:test";

import type { TLiteral } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import type { ServerInclude as ClientServerInclude } from "../client/resources/server";
import { COLLECTION_INCLUDES, type CollectionInclude } from "./collection.types";
import { SERVER_INCLUDES, type ServerInclude } from "./contract/actions";
import {
	DISCOVER_INCLUDES,
	type DiscoverListInclude,
	type DiscoverListQuery,
	DiscoverListQuerySchema,
	RECOMMENDATION_INCLUDES,
	type RecommendationInclude,
	type Top10Query,
	Top10QuerySchema,
} from "./discover.types";
import { DOWNLOADS_LIST_INCLUDES, type DownloadsListInclude } from "./downloads";
import { EPISODE_INCLUDES, type EpisodeInclude } from "./episode.types";
import * as common from "./index";
import { LIBRARY_INCLUDES, type LibraryInclude } from "./library.types";
import { MEDIA_FILE_INCLUDES, type MediaFileInclude } from "./media-file.types";
import {
	METADATA_INCLUDES,
	METADATA_LIST_INCLUDES,
	METADATA_SIMILAR_INCLUDES,
	type MetadataListInclude,
	type MetadataSimilarInclude,
} from "./metadata.types";
import { PERSON_INCLUDES, type PersonInclude } from "./people.types";
import { METADATA_PLAYBACK_PROGRESS_INCLUDES, type MetadataPlaybackProgressInclude } from "./playback-progress.types";
import {
	MY_PLAYBACK_SESSIONS_INCLUDES,
	type MyPlaybackSessionsInclude,
	PLAYBACK_SESSION_INCLUDES,
	type PlaybackSessionInclude,
} from "./playback-sessions";
import { PLAYLIST_ITEM_INCLUDES, type PlaylistItemInclude } from "./playlists";
import { PLUGIN_INCLUDES, type PluginInclude } from "./plugins";
import { PROFILE_INCLUDES, type ProfileInclude } from "./profile.types";
import { SEASON_INCLUDES, SEASON_LIST_INCLUDES, type SeasonInclude, type SeasonListInclude } from "./season.types";
import { USER_RATING_INCLUDES, type UserRatingInclude } from "./user-ratings.types";
import { USER_INCLUDES, type UserInclude } from "./user.types";
import { WATCHED_HISTORY_INCLUDES, type WatchedHistoryInclude } from "./watched-history.types";

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type AllTrue<Checks extends readonly unknown[]> = Checks[number] extends true ? true : false;

// Compile-time pins: every include type is its runtime array's element union (readonly tuple), never a hand-kept manual union.
const includeTypeChecks: AllTrue<
	[
		Equal<EpisodeInclude, "state" | "mediaFiles" | "images" | "actions">,
		Equal<typeof EPISODE_INCLUDES, readonly ["state", "mediaFiles", "images", "actions"]>,
		Equal<SeasonInclude, "episodes" | "images" | "progress">,
		Equal<SeasonListInclude, "progress">,
		Equal<typeof SEASON_LIST_INCLUDES, readonly ["progress"]>,
		Equal<CollectionInclude, "actions" | "images" | "providers" | "metadataCount">,
		Equal<LibraryInclude, "actions" | "scan" | "health" | "paths" | "configuration">,
		Equal<MediaFileInclude, "state" | "actions" | "streams" | "artifacts" | "chapters" | "configuration">,
		Equal<MetadataListInclude, "state" | "actions" | "images" | "genres" | "rating">,
		Equal<MetadataSimilarInclude, "state">,
		Equal<typeof METADATA_SIMILAR_INCLUDES, readonly ["state"]>,
		Equal<PersonInclude, "image">,
		Equal<ProfileInclude, "preferences">,
		Equal<PluginInclude, "contributions" | "config" | "grant">,
		Equal<UserInclude, "profiles" | "sessions">,
		Equal<WatchedHistoryInclude, "metadata" | "episode" | "season" | "backdrop">,
		Equal<MetadataPlaybackProgressInclude, "fileProgress" | "episodes">,
		Equal<PlaybackSessionInclude, "transcode" | "diagnostics">,
		Equal<MyPlaybackSessionsInclude, "display">,
		Equal<DownloadsListInclude, "display">,
		Equal<PlaylistItemInclude, "metadata" | "state">,
		Equal<UserRatingInclude, "metadata">,
		Equal<ServerInclude, "capabilities">,
		Equal<ClientServerInclude, ServerInclude>,
		Equal<DiscoverListInclude, Exclude<MetadataListInclude, "actions">>,
		Equal<RecommendationInclude, DiscoverListInclude | "reasons">,
		Equal<NonNullable<DiscoverListQuery["include"]>[number], RecommendationInclude>,
		Equal<NonNullable<Top10Query["include"]>[number], DiscoverListInclude>,
	]
> = true;

const EXPECTED_INCLUDES = [
	["EPISODE_INCLUDES", EPISODE_INCLUDES, ["state", "mediaFiles", "images", "actions"]],
	["SEASON_INCLUDES", SEASON_INCLUDES, ["episodes", "images", "progress"]],
	["SEASON_LIST_INCLUDES", SEASON_LIST_INCLUDES, ["progress"]],
	["COLLECTION_INCLUDES", COLLECTION_INCLUDES, ["actions", "images", "providers", "metadataCount"]],
	["LIBRARY_INCLUDES", LIBRARY_INCLUDES, ["actions", "scan", "health", "paths", "configuration"]],
	["MEDIA_FILE_INCLUDES", MEDIA_FILE_INCLUDES, ["state", "actions", "streams", "artifacts", "chapters", "configuration"]],
	["METADATA_LIST_INCLUDES", METADATA_LIST_INCLUDES, ["state", "actions", "images", "genres", "rating"]],
	["METADATA_SIMILAR_INCLUDES", METADATA_SIMILAR_INCLUDES, ["state"]],
	["PROFILE_INCLUDES", PROFILE_INCLUDES, ["preferences"]],
	["PERSON_INCLUDES", PERSON_INCLUDES, ["image"]],
	["PLUGIN_INCLUDES", PLUGIN_INCLUDES, ["contributions", "config", "grant"]],
	["USER_INCLUDES", USER_INCLUDES, ["profiles", "sessions"]],
	["WATCHED_HISTORY_INCLUDES", WATCHED_HISTORY_INCLUDES, ["metadata", "episode", "season", "backdrop"]],
	["METADATA_PLAYBACK_PROGRESS_INCLUDES", METADATA_PLAYBACK_PROGRESS_INCLUDES, ["fileProgress", "episodes"]],
	["PLAYBACK_SESSION_INCLUDES", PLAYBACK_SESSION_INCLUDES, ["transcode", "diagnostics"]],
	["MY_PLAYBACK_SESSIONS_INCLUDES", MY_PLAYBACK_SESSIONS_INCLUDES, ["display"]],
	["DOWNLOADS_LIST_INCLUDES", DOWNLOADS_LIST_INCLUDES, ["display"]],
	["PLAYLIST_ITEM_INCLUDES", PLAYLIST_ITEM_INCLUDES, ["metadata", "state"]],
	["USER_RATING_INCLUDES", USER_RATING_INCLUDES, ["metadata"]],
	["SERVER_INCLUDES", SERVER_INCLUDES, ["capabilities"]],
	["DISCOVER_INCLUDES", DISCOVER_INCLUDES, ["state", "images", "genres", "rating"]],
	["RECOMMENDATION_INCLUDES", RECOMMENDATION_INCLUDES, ["state", "images", "genres", "rating", "reasons"]],
	[
		"METADATA_INCLUDES",
		METADATA_INCLUDES,
		[
			"state",
			"actions",
			"images",
			"genres",
			"companies",
			"keywords",
			"cast",
			"crew",
			"collection",
			"collections",
			"rating",
			"seasons",
			"mediaFiles",
			"similar",
			"externalIds",
			"configuration",
		],
	],
] as const;

describe("include vocabularies", () => {
	test("include types are derived from their runtime arrays", () => {
		expect(includeTypeChecks).toBe(true);
	});

	test("every runtime array holds exactly the declared names in order, without duplicates", () => {
		for (const [name, actual, expected] of EXPECTED_INCLUDES) {
			expect([...actual], name).toEqual([...expected]);
			expect(new Set(actual).size, name).toBe(actual.length);
		}
	});

	test("every array is re-exported from the common barrel as the same reference", () => {
		expect(common.EPISODE_INCLUDES).toBe(EPISODE_INCLUDES);
		expect(common.SEASON_INCLUDES).toBe(SEASON_INCLUDES);
		expect(common.SEASON_LIST_INCLUDES).toBe(SEASON_LIST_INCLUDES);
		expect(common.COLLECTION_INCLUDES).toBe(COLLECTION_INCLUDES);
		expect(common.LIBRARY_INCLUDES).toBe(LIBRARY_INCLUDES);
		expect(common.MEDIA_FILE_INCLUDES).toBe(MEDIA_FILE_INCLUDES);
		expect(common.METADATA_LIST_INCLUDES).toBe(METADATA_LIST_INCLUDES);
		expect(common.METADATA_SIMILAR_INCLUDES).toBe(METADATA_SIMILAR_INCLUDES);
		expect(common.PROFILE_INCLUDES).toBe(PROFILE_INCLUDES);
		expect(common.PERSON_INCLUDES).toBe(PERSON_INCLUDES);
		expect(common.PLUGIN_INCLUDES).toBe(PLUGIN_INCLUDES);
		expect(common.USER_INCLUDES).toBe(USER_INCLUDES);
		expect(common.WATCHED_HISTORY_INCLUDES).toBe(WATCHED_HISTORY_INCLUDES);
		expect(common.METADATA_PLAYBACK_PROGRESS_INCLUDES).toBe(METADATA_PLAYBACK_PROGRESS_INCLUDES);
		expect(common.PLAYBACK_SESSION_INCLUDES).toBe(PLAYBACK_SESSION_INCLUDES);
		expect(common.MY_PLAYBACK_SESSIONS_INCLUDES).toBe(MY_PLAYBACK_SESSIONS_INCLUDES);
		expect(common.DOWNLOADS_LIST_INCLUDES).toBe(DOWNLOADS_LIST_INCLUDES);
		expect(common.PLAYLIST_ITEM_INCLUDES).toBe(PLAYLIST_ITEM_INCLUDES);
		expect(common.USER_RATING_INCLUDES).toBe(USER_RATING_INCLUDES);
		expect(common.SERVER_INCLUDES).toBe(SERVER_INCLUDES);
		expect(common.DISCOVER_INCLUDES).toBe(DISCOVER_INCLUDES);
		expect(common.RECOMMENDATION_INCLUDES).toBe(RECOMMENDATION_INCLUDES);
		expect(common.METADATA_INCLUDES).toBe(METADATA_INCLUDES);
	});

	test("discover and recommendation vocabularies stay tied to the metadata list vocabulary", () => {
		expect([...DISCOVER_INCLUDES]).toEqual(METADATA_LIST_INCLUDES.filter((name) => name !== "actions"));
		expect([...RECOMMENDATION_INCLUDES]).toEqual([...DISCOVER_INCLUDES, "reasons"]);
		expect(SEASON_LIST_INCLUDES.every((name) => SEASON_INCLUDES.includes(name))).toBe(true);
	});

	test("the discover query schemas accept exactly their runtime vocabularies", () => {
		expect(Value.Check(DiscoverListQuerySchema, { include: ["reasons"] })).toBe(true);
		expect(Value.Check(DiscoverListQuerySchema, { include: ["state", "rating"] })).toBe(true);
		expect(Value.Check(DiscoverListQuerySchema, { include: ["actions"] })).toBe(false);
		expect(Value.Check(DiscoverListQuerySchema, { include: ["bogus"] })).toBe(false);
		expect(Value.Check(DiscoverListQuerySchema, { include: ["state", "images", "genres", "rating", "reasons", "state"] })).toBe(false);
		expect(Value.Check(Top10QuerySchema, { include: ["state", "images", "genres", "rating"] })).toBe(true);
		expect(Value.Check(Top10QuerySchema, { include: ["reasons"] })).toBe(false);
		expect(Value.Check(Top10QuerySchema, { include: ["actions"] })).toBe(false);
		expect(Value.Check(Top10QuerySchema, { include: ["state", "images", "genres", "rating", "state"] })).toBe(false);
	});

	test("the discover query schemas use literal tuple unions matching their runtime arrays", () => {
		const literalValues = (schema: { anyOf: Array<{ const: string }> }): string[] => schema.anyOf.map((entry) => entry.const);

		expect(literalValues(DiscoverListQuerySchema.properties.include.items)).toEqual([...RECOMMENDATION_INCLUDES]);
		expect(literalValues(Top10QuerySchema.properties.include.items)).toEqual([...DISCOVER_INCLUDES]);
		type LiteralTuple<Values extends ReadonlyArray<string | number>> = {
			-readonly [Index in keyof Values]: Values[Index] extends string | number ? TLiteral<Values[Index]> : never;
		};
		expectTypeOf<(typeof DiscoverListQuerySchema.properties.include.items)["anyOf"]>().toEqualTypeOf<
			LiteralTuple<typeof RECOMMENDATION_INCLUDES>
		>();
		expectTypeOf<(typeof Top10QuerySchema.properties.include.items)["anyOf"]>().toEqualTypeOf<LiteralTuple<typeof DISCOVER_INCLUDES>>();
	});
});
