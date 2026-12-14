import { describe, expect, test } from "bun:test";
import {
	ImageSchema,
	LibrarySchema,
	MediaFileSchema,
	NotificationSchema,
	PlaylistSchema,
	ProfileSchema,
	SubtitleSchema,
	WatchlistSchema,
} from "./index";

/**
 * The default response of a resource is its frozen core. A field added to or removed from one of
 * these lists is a breaking change of the 1.7 API: it needs a major version, an ADR and a CHANGELOG
 * entry, not just an edit of the expected list.
 */
const CORE_FIELDS = [
	[
		"Library",
		LibrarySchema,
		"actions,artworkPolicy,createdAt,downloadsPolicy,icon,id,imageId,metadataLanguage,metadataRefreshPolicy,metadataStorageMode,name,nfoCaseInsensitive,nfoLookupDepth,recognitionStrategy,scanIgnorePatterns,scanMaxDepth,sidecarFlavor,sortOrder,subtitleStorageMode,trickplayAutoOnRefresh,trickplayStorageMode,type,updatedAt",
	],
	["Profile", ProfileSchema, "avatarUrl,createdAt,id,name,pin,policyId,updatedAt,userId"],
	["Playlist", PlaylistSchema, "createdAt,description,id,itemCount,name,updatedAt"],
	[
		"MediaFile",
		MediaFileSchema,
		"bitRate,createdAt,duration,edition,episodeId,fileName,filePath,formatName,id,isDefault,isEnabled,libraryId,metadataId,movieId,qualityTag,size,source,sourceMtimeMs,updatedAt",
	],
	["Notification", NotificationSchema, "createdAt,data,id,link,message,profileId,readAt,title,type,updatedAt,userId"],
	["Watchlist", WatchlistSchema, "createdAt,id,metadataId,profileId,updatedAt"],
	[
		"Subtitle",
		SubtitleSchema,
		"contentUrl,createdAt,extractable,foreignPartsOnly,format,fps,id,isDefault,isForced,isHearingImpaired,label,language,machineTranslated,mediaFileId,streamIndex,type,updatedAt",
	],
	["Image", ImageSchema, "contentType,createdAt,fileSize,height,id,localPath,optimizationVersion,stableKey,updatedAt,width"],
] as const;

describe("core fields of a resource", () => {
	test.each(CORE_FIELDS)("%s keeps its frozen core", (_name, schema, expected) => {
		expect(Object.keys(schema.properties).toSorted().join(",")).toBe(expected);
	});
});
