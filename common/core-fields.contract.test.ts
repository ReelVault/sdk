import { describe, expect, test } from "bun:test";

import {
	AnnouncementSchema,
	ApiKeySchema,
	CollectionSchema,
	CompanySchema,
	DownloadJobSchema,
	EpisodeSchema,
	GenreSchema,
	ImageConfigurationSchema,
	ImageSchema,
	KeywordSchema,
	LibraryConfigurationSchema,
	LibraryPathSchema,
	LibrarySchema,
	MediaFileConfigurationSchema,
	MediaFileSchema,
	MetadataConfigurationSchema,
	MetadataSchema,
	MovieSchema,
	NotificationSchema,
	PersonSchema,
	PlaylistSchema,
	ProfileSchema,
	ProviderSchema,
	SeasonSchema,
	SessionSchema,
	SubtitleEntityConfigurationSchema,
	SubtitleEntitySchema,
	SubtitleSchema,
	UserRatingSchema,
	UserSchema,
	WatchedHistorySchema,
} from "./index";

/**
 * The default response of a resource is its frozen core: the public ids, the
 * display fields and the counters a card or row needs — never a database row.
 * A field added to or removed from one of these lists is a breaking change of
 * the current API contract: it needs a major version, an ADR and a CHANGELOG
 * entry, not just an edit of the expected list.
 *
 * Every exported resource core is pinned here. Administrator configuration
 * (server paths, scan/storage/provider policy, match bookkeeping) lives in
 * the `*Configuration` fragments instead, reachable only through an
 * administrator-gated `include=configuration`; secrets (a profile PIN, a
 * session token) live only in write bodies.
 */
const CORE_FIELDS = [
	[
		"Metadata",
		MetadataSchema,
		"contentRating,createdAt,id,originCountry,originalTitle,overview,releaseDate,runtimeSeconds,status,tagline,title,type,updatedAt",
	],
	[
		"MediaFile",
		MediaFileSchema,
		"bitRate,createdAt,duration,edition,episodeId,fileName,formatName,id,isDefault,isEnabled,libraryId,metadataId,movieId,qualityTag,size,source,sourceMtimeMs,updatedAt",
	],
	["Library", LibrarySchema, "actions,createdAt,icon,id,imageId,name,sortOrder,type,updatedAt"],
	["Profile", ProfileSchema, "avatarUrl,createdAt,hasPin,id,name,policyId,updatedAt,userId"],
	["Image", ImageSchema, "contentType,createdAt,fileSize,height,id,updatedAt,width"],
	[
		"SubtitleEntity",
		SubtitleEntitySchema,
		"createdAt,foreignPartsOnly,format,fps,id,isDefault,isForced,isHearingImpaired,label,language,machineTranslated,mediaFileId,streamIndex,type,updatedAt",
	],
	[
		"Subtitle",
		SubtitleSchema,
		"contentUrl,createdAt,extractable,foreignPartsOnly,format,fps,id,isDefault,isForced,isHearingImpaired,label,language,machineTranslated,mediaFileId,streamIndex,type,updatedAt",
	],
	["Session", SessionSchema, "createdAt,expiresAt,id,impersonatedBy,ipAddress,updatedAt,userAgent,userId"],
	[
		"User",
		UserSchema,
		"banExpires,banReason,banned,createdAt,email,emailVerified,id,image,name,role,sessionIdleSeconds,sessionLifetimeSeconds,twoFactorEnabled,updatedAt",
	],
	["Genre", GenreSchema, "createdAt,id,name,stableKey,updatedAt"],
	["Keyword", KeywordSchema, "createdAt,id,name,stableKey,updatedAt"],
	["Company", CompanySchema, "createdAt,id,imageId,name,originalName,stableKey,updatedAt"],
	["Collection", CollectionSchema, "actions,createdAt,id,name,sortMode,stableKey,updatedAt"],
	["Person", PersonSchema, "biography,birthday,createdAt,gender,id,imageId,knownCredits,name,popularity,stableKey,updatedAt"],
	["Season", SeasonSchema, "airDate,createdAt,id,imageId,metadataId,name,overview,seasonNumber,stableKey,status,updatedAt"],
	[
		"Episode",
		EpisodeSchema,
		"absoluteNumber,airDate,createdAt,episodeNumber,episodeType,id,imageId,overview,seasonId,stableKey,title,updatedAt",
	],
	["Movie", MovieSchema, "createdAt,id,metadataId,stableKey,updatedAt"],
	["Provider", ProviderSchema, "createdAt,entityType,externalId,id,name,stableKey,updatedAt"],
	["Notification", NotificationSchema, "createdAt,data,id,link,message,profileId,readAt,title,type,updatedAt,userId"],
	["Playlist", PlaylistSchema, "autoRemoveWatched,createdAt,description,id,itemCount,kind,name,updatedAt"],
	["WatchedHistory", WatchedHistorySchema, "createdAt,durationWatched,id,isFullWatch,mediaFileId,profileId,updatedAt,watchedAt"],
	["UserRating", UserRatingSchema, "createdAt,id,metadataId,profileId,rating,updatedAt"],
	[
		"DownloadJob",
		DownloadJobSchema,
		"actions,createdAt,downloadUrl,errorCode,fileName,id,mediaFileId,metadataId,pinned,progressPercent,quality,sizeBytes,status,updatedAt",
	],
	["Announcement", AnnouncementSchema, "active,id,level,link,message,title,updatedAt"],
	["ApiKey", ApiKeySchema, "createdAt,createdByName,expiresAt,id,keyPrefix,lastUsedAt,name,scope"],
] as const;

/**
 * Not a public core: a library path is administrator configuration reached
 * only through `include=paths`, so its server path and per-path policy are
 * the resource itself. Frozen like the cores, exempt from the leak scan.
 */
const ADMIN_FRAGMENT_FIELDS = [
	[
		"LibraryPath",
		LibraryPathSchema,
		"artworkPolicy,createdAt,downloadsPolicy,id,isActive,libraryId,metadataRefreshPolicy,metadataStorageMode,nfoCaseInsensitive,nfoLookupDepth,path,recognitionStrategy,scanIgnorePatterns,scanMaxDepth,stableKey,subtitleStorageMode,trickplayAutoOnRefresh,trickplayStorageMode,updatedAt",
	],
] as const;

/** Field names that must never appear in a public core: secrets, server paths and administrator policy. */
const FORBIDDEN_FIELDS = new Set([
	"pin",
	"token",
	"password",
	"secret",
	"filePath",
	"localPath",
	"sourcePath",
	"path",
	"optimizationVersion",
	"primaryProviderId",
	"numberingMode",
	"sortTitle",
	"metadataStorageMode",
	"sidecarFlavor",
	"scanIgnorePatterns",
	"scanMaxDepth",
	"nfoLookupDepth",
	"nfoCaseInsensitive",
	"recognitionStrategy",
	"trickplayStorageMode",
	"trickplayAutoOnRefresh",
	"subtitleStorageMode",
	"metadataLanguage",
]);

function coreFields(schema: { properties: Record<string, unknown> }): string[] {
	return Object.keys(schema.properties);
}

describe("core fields of a resource", () => {
	test.each(CORE_FIELDS)("%s keeps its frozen core", (_name, schema, expected) => {
		expect(coreFields(schema).toSorted().join(",")).toBe(expected);
	});

	test.each(ADMIN_FRAGMENT_FIELDS)("%s keeps its frozen administrator fragment", (_name, schema, expected) => {
		expect(coreFields(schema).toSorted().join(",")).toBe(expected);
	});

	test("no public core carries a server path, a secret or a policy field", () => {
		const leaked = CORE_FIELDS.flatMap(([name, schema]) =>
			coreFields(schema)
				.filter((field) => FORBIDDEN_FIELDS.has(field) || field.endsWith("Policy") || field.endsWith("Path"))
				.map((field) => `${name}.${field}`),
		);

		expect(leaked).toEqual([]);
	});
});

describe("administrator configuration fragments", () => {
	test("a media file's server path rides the configuration fragment, not the core", () => {
		expect(coreFields(MediaFileConfigurationSchema).toSorted()).toEqual(["filePath"]);
	});

	test("a library's scan, storage and provider policy rides the configuration fragment", () => {
		expect(coreFields(LibraryConfigurationSchema).toSorted().join(",")).toBe(
			"artworkPolicy,downloadsPolicy,metadataLanguage,metadataRefreshPolicy,metadataStorageMode,nfoCaseInsensitive,nfoLookupDepth,recognitionStrategy,scanIgnorePatterns,scanMaxDepth,sidecarFlavor,subtitleStorageMode,trickplayAutoOnRefresh,trickplayStorageMode",
		);
	});

	test("a title's provider identity and match bookkeeping ride the configuration fragment", () => {
		expect(coreFields(MetadataConfigurationSchema).toSorted().join(",")).toBe(
			"budget,hasMissingTranslation,matchScore,numberingMode,popularity,primaryProviderId,revenue,sortTitle,stableKey",
		);
	});

	test("an image's server path and a subtitle track's server path ride their configuration fragments", () => {
		expect(coreFields(ImageConfigurationSchema).toSorted()).toEqual(["id", "localPath", "optimizationVersion", "stableKey"]);
		expect(coreFields(SubtitleEntityConfigurationSchema).toSorted()).toEqual(["filePath", "id"]);
	});
});
