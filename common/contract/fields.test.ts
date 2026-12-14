import { describe, expect, test } from "bun:test";
import { PlaybackViewResponseSchema } from "../composite-views";
import { PlaylistItemSchema, PlaylistMetadataCardSchema } from "../playlists";
import { FieldsQuerySchema } from "./filters";

const common = await import("../index");

/**
 * Field projection lives in the query contract, not in the response model:
 * the unprojected detail (`*ByIdResponse`) and list (`*ListItem`) schemas
 * keep every core property required, and a property is optional only when
 * the route adds it through `include` (or when the core schema itself
 * declares it optional: the server-owned `actions` policy, inheritance
 * overrides an older server may omit, or installer/legacy fields). This
 * test walks those schemas and fails on any other optional property, so a
 * deep-partialled response model cannot come back unnoticed. A new
 * `*ByIdResponseSchema`/`*ListItemSchema` is discovered automatically and
 * must be classified in `EXPECTED_OPTIONAL_PROPERTIES` below.
 */
const EXPECTED_OPTIONAL_PROPERTIES: Record<string, readonly string[]> = {
	CollectionByIdResponseSchema: ["actions", "images", "metadataCount", "providers"],
	DownloadsListItemSchema: ["actions", "episodeNumber", "episodeTitle", "mediaType", "pinned", "seasonNumber", "title", "type"],
	EpisodeByIdResponseSchema: ["actions", "images", "mediaFiles", "state"],
	LibraryByIdResponseSchema: [
		"actions",
		"artworkPolicy",
		"downloadsPolicy",
		"health",
		"metadataRefreshPolicy",
		"nfoCaseInsensitive",
		"nfoLookupDepth",
		"paths",
		"recognitionStrategy",
		"scan",
		"scanIgnorePatterns",
		"scanMaxDepth",
		"subtitleStorageMode",
		"trickplayAutoOnRefresh",
		"trickplayStorageMode",
	],
	LibraryListItemSchema: [
		"actions",
		"artworkPolicy",
		"downloadsPolicy",
		"health",
		"mediaFileCount",
		"mediaFiles",
		"metadataRefreshPolicy",
		"nfoCaseInsensitive",
		"nfoLookupDepth",
		"paths",
		"recognitionStrategy",
		"scan",
		"scanIgnorePatterns",
		"scanMaxDepth",
		"scanTimeoutMinutes",
		"subtitleStorageMode",
		"totalMediaFiles",
		"totalSize",
		"trickplayAutoOnRefresh",
		"trickplayStorageMode",
	],
	MediaFileByIdResponseSchema: [
		"actions",
		"artifacts",
		"audioStreamCount",
		"audioStreams",
		"chapters",
		"state",
		"subtitleCount",
		"subtitles",
		"videoStreams",
	],
	MediaFileListItemSchema: [
		"actions",
		"artifacts",
		"audioStreamCount",
		"audioStreams",
		"chapters",
		"state",
		"subtitleCount",
		"subtitles",
		"videoStreams",
	],
	MetadataByIdResponseSchema: [
		"actions",
		"cast",
		"collection",
		"collections",
		"companies",
		"contentRating",
		"crew",
		"externalIds",
		"genres",
		"images",
		"keywords",
		"latestMediaCreatedAt",
		"mediaFiles",
		"newContent",
		"rating",
		"seasons",
		"similar",
		"state",
	],
	MetadataListItemSchema: ["actions", "contentRating", "genres", "images", "latestMediaCreatedAt", "newContent", "rating", "state"],
	MyPlaybackSessionsListItemSchema: ["bitRate", "episodeNumber", "episodeTitle", "metadataId", "releaseDate", "seasonNumber"],
	PersonByIdResponseSchema: ["image"],
	PlaybackSessionByIdResponseSchema: ["diagnostics", "heartbeatIntervalMs", "transcode"],
	PlaybackViewResponseSchema: [
		"actions",
		"chapters",
		"episode",
		"markers",
		"nextEpisode",
		"progress",
		"segmentModes",
		"segments",
		"subtitleDelayMs",
		"subtitles",
	],
	PlaylistItemSchema: ["metadata"],
	PluginByIdResponseSchema: [
		"actions",
		"config",
		"configReadError",
		"contributions",
		"cspDisabled",
		"description",
		"errorCode",
		"failurePhase",
		"grant",
		"installedAt",
		"integrityOk",
		"pinned",
		"source",
	],
	ProfileByIdResponseSchema: ["policyId", "preferences"],
	SeasonByIdResponseSchema: ["episodes", "images"],
	UserByIdResponseSchema: ["actions", "profiles", "sessionIdleSeconds", "sessionLifetimeSeconds", "sessions"],
	WatchedHistoryListItemSchema: ["backdrop", "episode", "metadata", "season"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function propertiesOf(schema: unknown): Record<string, unknown> | undefined {
	if (!isRecord(schema)) return undefined;
	return isRecord(schema.properties) ? schema.properties : undefined;
}

function optionalProperties(schema: unknown): string[] {
	const properties = propertiesOf(schema);
	if (!properties) return [];

	const required = new Set<string>();
	if (isRecord(schema) && Array.isArray(schema.required)) {
		for (const name of schema.required) {
			if (typeof name === "string") required.add(name);
		}
	}

	return Object.keys(properties)
		.filter((name) => !required.has(name))
		.toSorted();
}

/** The object member behind `t.Nullable(...)` unions; `t.Optional` adds no wrapper schema. */
function unwrapNullable(schema: unknown): unknown {
	if (propertiesOf(schema)) return schema;
	if (!isRecord(schema)) return schema;

	for (const key of ["anyOf", "oneOf"] as const) {
		const members = schema[key];
		if (!Array.isArray(members)) continue;
		for (const member of members) {
			if (propertiesOf(member)) return member;
		}
	}

	return schema;
}

function isResponseModel(name: string, value: unknown): boolean {
	return (
		isRecord(value) &&
		(name.endsWith("ByIdResponseSchema") ||
			name.endsWith("ListItemSchema") ||
			name === "PlaylistItemSchema" ||
			name === "PlaybackViewResponseSchema")
	);
}

describe("unprojected response models", () => {
	test("every detail and list response model is classified, with no unexpected optional properties", () => {
		const discovered = Object.entries(common).filter(([name, value]) => isResponseModel(name, value));

		expect(discovered.map(([name]) => name).toSorted()).toEqual(Object.keys(EXPECTED_OPTIONAL_PROPERTIES).toSorted());

		for (const [name, schema] of discovered) {
			const expected = EXPECTED_OPTIONAL_PROPERTIES[name];
			if (!expected) throw new Error(`unclassified response model: ${name}`);

			expect(optionalProperties(schema), name).toEqual([...expected]);
		}
	});

	test("the formerly projected nested rows keep their core properties required", () => {
		// `contentRating` is the metadata core's own documented optional (older
		// servers omit it); `state` on the playlist card is its `include` part.
		expect(optionalProperties(PlaylistMetadataCardSchema)).toEqual(["contentRating", "state"]);
		expect(optionalProperties(PlaylistItemSchema.properties.metadata)).toEqual(["contentRating", "state"]);
		expect(optionalProperties(PlaybackViewResponseSchema.properties.metadata)).toEqual(["contentRating"]);
		expect(optionalProperties(unwrapNullable(PlaybackViewResponseSchema.properties.episode))).toEqual([]);
	});

	test("no deep-partial response factory is exported", () => {
		expect(Object.keys(common)).not.toContain("ProjectedResponseSchema");
	});
});

describe("fields query contract", () => {
	test("documents the mask over the core row and the requested includes", () => {
		const fieldsDescription: unknown = FieldsQuerySchema.properties.fields.description;
		const fieldsExamples: unknown = FieldsQuerySchema.properties.fields.examples;

		expect(typeof fieldsDescription).toBe("string");
		expect(fieldsDescription).toContain("`include`");
		expect(fieldsDescription).toContain("core row");
		expect(Array.isArray(fieldsExamples) && fieldsExamples.includes("id,title,images.imageType")).toBe(true);
	});
});
