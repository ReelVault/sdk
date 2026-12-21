import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { ResourceActionsSchema } from "./contract/actions";
import type { FieldsQuery } from "./contract/fields";
import type { PaginationQuery } from "./contract/pagination";
import { ErrorCodeSchema } from "./errors";
import { LibraryScanProgressSchema } from "./library-scan";
import { LibraryTypeSchema } from "./library-type";
import { MediaFileSchema } from "./media-file.types";
import { t } from "./schema-t";
import { EntitySchema, WireTimestamp } from "./schema-utils";

export const MetadataStorageModeSchema = t.Union([t.Literal("database"), t.Literal("sidecar"), t.Literal("database_and_sidecar")], {
	$id: "MetadataStorageMode",
});

export type MetadataStorageMode = typeof MetadataStorageModeSchema.static;

/** Target dialect for sidecar NFO files. Kodi's format is the one Plex and Jellyfin also read. */
export const SidecarFlavorSchema = t.Union([t.Literal("reelvault"), t.Literal("kodi")], { $id: "SidecarFlavor" });

export type SidecarFlavor = typeof SidecarFlavorSchema.static;

/** A local sidecar asset inside a library root that the scanner ignores, with the reason it was left out. */
export const IgnoredSidecarAssetSchema = t.Object(
	{ path: t.String(), fileName: t.String(), reason: t.String() },
	{ $id: "IgnoredSidecarAsset" },
);

export type IgnoredSidecarAsset = typeof IgnoredSidecarAssetSchema.static;

/** Where trickplay previews are stored; null or omitted inherits the server-wide setting. */
export const TrickplayStorageModeSchema = t.Union([t.Literal("global"), t.Literal("sidecar"), t.Null()], { $id: "TrickplayStorageMode" });

export type TrickplayStorageMode = typeof TrickplayStorageModeSchema.static;

/** Per-library auto-generation override; null or omitted inherits the server-wide setting. */
export const TrickplayAutoOnRefreshSchema = t.Union([t.Boolean(), t.Null()], { $id: "TrickplayAutoOnRefresh" });

export type TrickplayAutoOnRefresh = typeof TrickplayAutoOnRefreshSchema.static;

export const DownloadsPolicySchema = t.Union([t.Literal("inherit"), t.Literal("enabled"), t.Literal("disabled"), t.Null()], {
	$id: "DownloadsPolicy",
});
export type DownloadsPolicy = typeof DownloadsPolicySchema.static;

export const MetadataRefreshPolicySchema = t.Union(
	[t.Literal("inherit"), t.Literal("auto"), t.Literal("manual"), t.Literal("never"), t.Null()],
	{ $id: "MetadataRefreshPolicy" },
);
export type MetadataRefreshPolicy = typeof MetadataRefreshPolicySchema.static;

export const RecognitionStrategySchema = t.Union(
	[t.Literal("inherit"), t.Literal("auto"), t.Literal("movies_first"), t.Literal("series_first"), t.Literal("name_only"), t.Null()],
	{ $id: "RecognitionStrategy" },
);
export type RecognitionStrategy = typeof RecognitionStrategySchema.static;

export const ArtworkPolicySchema = t.Union(
	[t.Literal("inherit"), t.Literal("download"), t.Literal("local_only"), t.Literal("none"), t.Null()],
	{ $id: "ArtworkPolicy" },
);
export type ArtworkPolicy = typeof ArtworkPolicySchema.static;

/** Per-library metadata provider override; omitted providers keep the global order. */
export const LibraryProviderPrioritySchema = t.Object(
	{
		providerId: t.String({ minLength: 1 }),
		priority: t.Integer({ minimum: 1, maximum: 10_000 }),
		enabled: t.Boolean(),
	},
	{ $id: "LibraryProviderPriority" },
);

export type LibraryProviderPriority = typeof LibraryProviderPrioritySchema.static;

/** Null or 0 means the server default; positive minutes cap one library's scan. */
export const ScanTimeoutMinutesSchema = t.Union([t.Integer({ minimum: 0, maximum: 1440 }), t.Null()], { $id: "ScanTimeoutMinutes" });

export type ScanTimeoutMinutes = typeof ScanTimeoutMinutesSchema.static;

const LibraryPolicyProperties = {
	/** Per-library trickplay storage override; null = server-wide setting. */
	trickplayStorageMode: t.Optional(TrickplayStorageModeSchema),
	/** Per-library auto-generation override; null = server-wide setting. */
	trickplayAutoOnRefresh: t.Optional(TrickplayAutoOnRefreshSchema),
	/** Per-library subtitle cache override; null = server-wide setting. */
	subtitleStorageMode: t.Optional(TrickplayStorageModeSchema),
	downloadsPolicy: t.Optional(DownloadsPolicySchema),
	metadataRefreshPolicy: t.Optional(MetadataRefreshPolicySchema),
	recognitionStrategy: t.Optional(RecognitionStrategySchema),
	artworkPolicy: t.Optional(ArtworkPolicySchema),
	scanIgnorePatterns: t.Optional(t.Union([t.String(), t.Null()])),
	scanMaxDepth: t.Optional(t.Union([t.Integer({ minimum: 1, maximum: 64 }), t.Null()])),
	nfoLookupDepth: t.Optional(t.Union([t.Integer({ minimum: 1, maximum: 10 }), t.Null()])),
	nfoCaseInsensitive: t.Optional(t.Union([t.Boolean(), t.Null()])),
};

/**
 * The library core every signed-in client may read: the name, type, icon and
 * listing order a library row or picker shows. Scan, storage and provider
 * policy is administrator configuration (`LibraryConfiguration`), never core —
 * libraries are readable by any signed-in user while that policy is not.
 */
export const LibrarySchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		type: LibraryTypeSchema,
		/** Position in the order every client lists the libraries in. */
		sortOrder: t.Integer(),
		/** Optional library image; null falls back to the library name's initials in clients. */
		imageId: t.Nullable(t.String()),
		/**
		 * `"lucide:<icon-name>"` for a built-in icon (kebab-case lucide name), `"upload:<iso-timestamp>"` for an uploaded
		 * image served by GET /v1/libraries/:id/icon, null for the default icon of the library type.
		 */
		icon: t.Nullable(t.String()),
		/** Server-owned policy; inherited by `LibraryWithRelationsSchema` through the composite. */
		actions: t.Optional(ResourceActionsSchema),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Library" },
);

export type Library = typeof LibrarySchema.static;

/** Administrator-only configuration of a library (`include=configuration`): its scan, storage and provider policy. */
export const LibraryConfigurationSchema = t.Object(
	{
		metadataStorageMode: MetadataStorageModeSchema,
		sidecarFlavor: SidecarFlavorSchema,
		...LibraryPolicyProperties,
		/** Per-library metadata language override (ISO code); null = provider default. */
		metadataLanguage: t.Union([t.String(), t.Null()]),
	},
	{ $id: "LibraryConfiguration" },
);

export type LibraryConfiguration = typeof LibraryConfigurationSchema.static;

export { type LibraryType, LibraryTypeSchema } from "./library-type";

export const LibraryPathSchema = EntitySchema(
	t.Object({
		id: t.String(),
		libraryId: t.String(),
		stableKey: t.String(),
		path: t.String(),
		isActive: t.Boolean(),
		metadataStorageMode: t.Union([t.Literal("database"), t.Literal("sidecar"), t.Literal("database_and_sidecar"), t.Null()]),
		...LibraryPolicyProperties,
	}),
	"LibraryPath",
);

export const LibraryPathWithStatsSchema = t.Composite(
	[
		LibraryPathSchema,
		t.Object({
			fileCount: t.Optional(t.Integer()),
			totalSize: t.Optional(t.Integer()),
			size: t.Optional(t.Integer()),
		}),
	],
	{ $id: "LibraryPathWithStats" },
);

export const LibraryWithRelationsSchema = t.Composite(
	[
		LibrarySchema,
		t.Object({
			paths: t.Array(LibraryPathWithStatsSchema),
			// Loaded only when `fields` includes mediaFiles (or in dedicated file
			// endpoints) — row-level file lists on every library query would be
			// prohibitive, so the contract cannot promise them unconditionally.
			mediaFiles: t.Optional(t.Array(MediaFileSchema)),
			totalMediaFiles: t.Optional(t.Integer()),
			totalSize: t.Optional(t.Integer()),
			mediaFileCount: t.Optional(t.Integer()),
			providerPriorities: t.Optional(t.Array(LibraryProviderPrioritySchema)),
			scanTimeoutMinutes: t.Optional(ScanTimeoutMinutesSchema),
			/** Administrator-only configuration, projected by the detail reads. */
			configuration: t.Optional(LibraryConfigurationSchema),
		}),
	],
	{ $id: "LibraryWithRelations" },
);

export type LibraryWithRelations = typeof LibraryWithRelationsSchema.static;

/** One path as it is now: on disk, and whether the filesystem watcher covers it. */
export const LibraryPathHealthSchema = t.Object(
	{
		pathId: t.String(),
		path: t.String(),
		exists: t.Boolean(),
		isDirectory: t.Boolean(),
		/** `unwatchable` means a fallback scan runs on the path instead of live file events. */
		watchStatus: t.Union([t.Literal("watching"), t.Literal("unwatchable")]),
		/** Stable code of why the watcher gave up on the path (e.g. `library.path_missing`); the reason's text is never sent. */
		unwatchableCode: t.Optional(ErrorCodeSchema),
		unwatchableSince: t.Optional(WireTimestamp),
	},
	{ $id: "LibraryPathHealth" },
);

export type LibraryPathHealth = typeof LibraryPathHealthSchema.static;

export const LibraryHealthSchema = t.Object(
	{
		libraryId: t.String(),
		/** Finished scan of the library, or null when it was never scanned. */
		lastScanAt: t.Union([WireTimestamp, t.Null()]),
		paths: t.Array(LibraryPathHealthSchema),
	},
	{ $id: "LibraryHealth" },
);

export type LibraryHealth = typeof LibraryHealthSchema.static;

export const LibraryHealthResponseSchema = t.Object(
	{
		data: t.Array(LibraryHealthSchema),
	},
	{ $id: "LibraryHealthResponse" },
);

export type LibraryHealthResponse = typeof LibraryHealthResponseSchema.static;

/** The `include` values `GET /libraries` and `GET /libraries/:id` accept; every fragment is off by default. `configuration` (scan/storage/provider policy) is administrator-only. */
export const LIBRARY_INCLUDES = ["actions", "scan", "health", "paths", "configuration"] as const;

export type LibraryInclude = (typeof LIBRARY_INCLUDES)[number];

/**
 * Query of `GET /libraries/:id`: `fields` projects the core row, `include` adds the named fragments, and
 * `siblings: true` answers the full detail (`LibraryDetail`) with every other library in `siblings`.
 */
export type LibraryByIdQuery<F extends string = string> = FieldsQuery<F> & {
	include?: LibraryInclude[] | undefined;
	siblings?: boolean | undefined;
};

/**
 * `GET /libraries/:id` response: the frozen core row always (`actions` stays
 * the core schema's optional server-owned policy, present only when asked
 * for), and each `include` fragment — its paths, its current scan progress
 * (`scan`, null when no scan is queued or running), its path health
 * (`health`) or, for administrators, its scan/storage/provider policy
 * (`configuration`) — only when its value was requested.
 */
export const LibraryByIdResponseSchema = t.Composite(
	[
		LibrarySchema,
		t.Object({
			paths: t.Optional(t.Array(LibraryPathWithStatsSchema)),
			scan: t.Optional(t.Union([LibraryScanProgressSchema, t.Null()])),
			health: t.Optional(LibraryHealthSchema),
			configuration: t.Optional(LibraryConfigurationSchema),
		}),
	],
	{ $id: "LibraryByIdResponse" },
);

export type LibraryByIdResponse = typeof LibraryByIdResponseSchema.static;

/**
 * `GET /libraries` row: the same frozen core row as the by-id read, and each
 * `include` fragment only when its value was requested.
 */
export const LibraryListItemSchema = t.Composite(
	[
		LibrarySchema,
		t.Object({
			paths: t.Optional(t.Array(LibraryPathWithStatsSchema)),
			scan: t.Optional(t.Union([LibraryScanProgressSchema, t.Null()])),
			health: t.Optional(LibraryHealthSchema),
			configuration: t.Optional(LibraryConfigurationSchema),
			// Projected row data: a `fields` projection that names one gets it.
			mediaFiles: t.Optional(t.Array(MediaFileSchema)),
			totalMediaFiles: t.Optional(t.Integer()),
			totalSize: t.Optional(t.Integer()),
			mediaFileCount: t.Optional(t.Integer()),
			scanTimeoutMinutes: t.Optional(ScanTimeoutMinutesSchema),
		}),
	],
	{ $id: "LibraryListItem" },
);

export type LibraryListItem = typeof LibraryListItemSchema.static;

/** Query of `GET /libraries`: paging, filters, sorting, `fields` projection and the opt-in `include` fragments. */
export type LibraryListQuery<F extends string = string> = PaginationQuery &
	FieldsQuery<F> &
	LibraryFilters &
	LibrarySorting & { include?: LibraryInclude[] | undefined };

/** GET /libraries/:libraryId — `siblings` is attached only when `?siblings=true` is passed. */
export const LibraryDetailSchema = t.Composite(
	[
		LibraryWithRelationsSchema,
		t.Object({
			siblings: t.Optional(t.Array(LibraryWithRelationsSchema)),
		}),
	],
	{ $id: "LibraryDetail" },
);

/** Interface (not the schema static) so `SelectFields` mapping relates it to `LibraryWithRelations`. */
export interface LibraryDetail extends LibraryWithRelations {
	siblings?: LibraryWithRelations[];
}

/** `POST /libraries/:libraryId/image` — the uploaded image replaces any previous library image. */
export const LibraryImageResponseSchema = t.Object(
	{
		imageId: t.String(),
	},
	{ $id: "LibraryImageResponse" },
);

export type LibraryImageResponse = typeof LibraryImageResponseSchema.static;

export const CreateLibraryPathSchema = t.Object(
	{
		path: t.String({ minLength: 1 }),
		// null clears a per-path override back to the library default.
		metadataStorageMode: t.Optional(t.Union([MetadataStorageModeSchema, t.Null()])),
		...LibraryPolicyProperties,
	},
	{ $id: "CreateLibraryPath" },
);

export type CreateLibraryPath = typeof CreateLibraryPathSchema.static;

export const CreateLibrarySchema = t.Object(
	{
		name: t.String({ minLength: 1 }),
		type: LibraryTypeSchema,
		metadataStorageMode: t.Optional(MetadataStorageModeSchema),
		sidecarFlavor: t.Optional(SidecarFlavorSchema),
		...LibraryPolicyProperties,
		metadataLanguage: t.Optional(t.Union([t.String(), t.Null()])),
		providerPriorities: t.Optional(t.Array(LibraryProviderPrioritySchema)),
		paths: t.Array(CreateLibraryPathSchema),
		scanTimeoutMinutes: t.Optional(ScanTimeoutMinutesSchema),
		/** Same values as `Library.icon`: `"lucide:<icon-name>"`, `"upload:<iso-timestamp>"`, or null for the type's default icon. */
		icon: t.Optional(t.Union([t.String(), t.Null()])),
	},
	{ $id: "CreateLibrary" },
);

export type CreateLibrary = typeof CreateLibrarySchema.static;

export const UpdateLibrarySchema = t.Partial(CreateLibrarySchema, { $id: "UpdateLibrary" });

export type UpdateLibrary = typeof UpdateLibrarySchema.static;

export const LibraryFiltersSchema = t.Object(
	{
		name: t.Optional(t.String()),
		type: t.Optional(LibraryTypeSchema),
	},
	{ $id: "LibraryFilters" },
);

export type LibraryFilters = typeof LibraryFiltersSchema.static;

export const LibrarySortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("name"), t.Literal("type"), t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "LibrarySorting" },
);

export type LibrarySorting = typeof LibrarySortingSchema.static;
