import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const AdminStatsMemorySchema = t.Object(
	{
		rss: t.Number({ minimum: 0 }),
		heapTotal: t.Number({ minimum: 0 }),
		heapUsed: t.Number({ minimum: 0 }),
		heapLimit: t.Optional(t.Number({ minimum: 0 })),
		external: t.Number({ minimum: 0 }),
		arrayBuffers: t.Number({ minimum: 0 }),
	},
	{ $id: "AdminStatsMemory" },
);

export type AdminStatsMemory = typeof AdminStatsMemorySchema.static;

export const AdminStatsSystemMemorySchema = t.Object(
	{
		usedMb: t.Number({ minimum: 0 }),
		totalMb: t.Number({ minimum: 0 }),
		percent: t.Number({ minimum: 0, maximum: 100 }),
	},
	{ $id: "AdminStatsSystemMemory" },
);

export type AdminStatsSystemMemory = typeof AdminStatsSystemMemorySchema.static;

export const AdminStatsStreamingSchema = t.Object(
	{
		activeSessions: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminStatsStreaming" },
);

export type AdminStatsStreaming = typeof AdminStatsStreamingSchema.static;

export const AdminStatsWorkersSchema = t.Object(
	{
		active: t.Integer({ minimum: 0 }),
		waiting: t.Integer({ minimum: 0 }),
		completed: t.Integer({ minimum: 0 }),
		failed: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminStatsWorkers" },
);

export type AdminStatsWorkers = typeof AdminStatsWorkersSchema.static;

export const AdminStatsMediaSchema = t.Object(
	{
		totalFiles: t.Integer({ minimum: 0 }),
		totalSize: t.Integer({ minimum: 0 }),
		moviesCount: t.Integer({ minimum: 0 }),
		episodesCount: t.Integer({ minimum: 0 }),
		withQualityCount: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminStatsMedia" },
);

export type AdminStatsMedia = typeof AdminStatsMediaSchema.static;

export const AdminStatsMetadataSchema = t.Object(
	{
		totalCount: t.Integer({ minimum: 0 }),
		moviesCount: t.Integer({ minimum: 0 }),
		tvShowsCount: t.Integer({ minimum: 0 }),
		lowConfidenceCount: t.Integer({ minimum: 0 }),
		missingTranslationCount: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminStatsMetadata" },
);

export type AdminStatsMetadata = typeof AdminStatsMetadataSchema.static;

export const AdminStatsMarkersSchema = t.Object(
	{
		totalCount: t.Integer({ minimum: 0 }),
		introsCount: t.Integer({ minimum: 0 }),
		creditsCount: t.Integer({ minimum: 0 }),
		highlightsCount: t.Integer({ minimum: 0 }),
		fromPluginsCount: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminStatsMarkers" },
);

export type AdminStatsMarkers = typeof AdminStatsMarkersSchema.static;

export const AdminStatsSchema = t.Object(
	{
		uptime: t.Number({ minimum: 0 }),
		memory: AdminStatsMemorySchema,
		systemMemory: t.Optional(AdminStatsSystemMemorySchema),
		pressure: t.Optional(t.Union([t.Literal("low"), t.Literal("medium"), t.Literal("high"), t.Literal("critical")])),
		streaming: AdminStatsStreamingSchema,
		timestamp: WireTimestamp,
		workers: t.Optional(AdminStatsWorkersSchema),
		media: t.Optional(AdminStatsMediaSchema),
		metadata: t.Optional(AdminStatsMetadataSchema),
		markers: t.Optional(AdminStatsMarkersSchema),
	},
	{ $id: "AdminStats" },
);

export type AdminStats = typeof AdminStatsSchema.static;

export const AdminCacheDirStatsSchema = t.Object(
	{
		bytes: t.Integer({ minimum: 0 }),
		files: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminCacheDirStats" },
);
export const AdminCacheStatsDiskSchema = t.Object(
	{
		transcodes: AdminCacheDirStatsSchema,
		images: AdminCacheDirStatsSchema,
		subtitles: AdminCacheDirStatsSchema,
	},
	{ $id: "AdminCacheStatsDisk" },
);

export type AdminCacheStatsDisk = typeof AdminCacheStatsDiskSchema.static;

export const AdminCacheStatsMemoryItemSchema = t.Object(
	{
		name: t.String({ maxLength: 100 }),
		entries: t.Integer({ minimum: 0 }),
		maxSize: t.Nullable(t.Integer({ minimum: 1 })),
		hits: t.Integer({ minimum: 0 }),
		misses: t.Integer({ minimum: 0 }),
		hitRate: t.Nullable(t.Number({ minimum: 0, maximum: 1 })),
	},
	{ $id: "AdminCacheStatsMemoryItem" },
);

export type AdminCacheStatsMemoryItem = typeof AdminCacheStatsMemoryItemSchema.static;

export const AdminCacheStatsSchema = t.Object(
	{
		timestamp: WireTimestamp,
		disk: AdminCacheStatsDiskSchema,
		memory: t.Array(AdminCacheStatsMemoryItemSchema),
	},
	{ $id: "AdminCacheStats" },
);

export type AdminCacheStats = typeof AdminCacheStatsSchema.static;

export const ImageCachePurgeResultSchema = t.Object(
	{
		dryRun: t.Boolean(),
		files: t.Integer({ minimum: 0 }),
		bytes: t.Integer({ minimum: 0 }),
		/** Present on a dry run, capped by the server. */
		paths: t.Optional(t.Array(t.String())),
	},
	{ $id: "ImageCachePurgeResult" },
);

export type ImageCachePurgeResult = typeof ImageCachePurgeResultSchema.static;
