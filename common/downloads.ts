import { ResourceActionsSchema } from "./contract/actions";
import { BulkItemResultSchema, type BulkResult, BulkResultSchemaWith } from "./contract/bulk";
import type { FieldsQuery, SelectFields } from "./contract/fields";
import type { Page } from "./contract/page";
import { PaginationMetaSchema } from "./contract/pagination";
import { ErrorCodeSchema } from "./errors";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/** Lifecycle of an offline download job. */
export const DOWNLOAD_STATUSES = ["pending", "processing", "completed", "failed", "cancelled"] as const;

// Explicit tuple, not `.map(t.Literal)`: an array union widens to `TUnion<TLiteral<...>[]>` in the
// emitted declarations, which collapses Elysia's derived types to `never` in consumers.
// The parity test in downloads.test.ts pins these literals to DOWNLOAD_STATUSES.
export const DownloadStatusSchema = t.Union(
	[t.Literal("pending"), t.Literal("processing"), t.Literal("completed"), t.Literal("failed"), t.Literal("cancelled")],
	{ $id: "DownloadStatus" },
);

export type DownloadStatus = (typeof DOWNLOAD_STATUSES)[number];

export const DownloadJobSchema = t.Object(
	{
		id: t.String(),
		mediaFileId: t.String(),
		/** Title of the download's media file; null when the file is no longer linked to one. */
		metadataId: t.Nullable(t.String()),
		quality: t.String(),
		status: DownloadStatusSchema,
		progressPercent: t.Number(),
		sizeBytes: t.Nullable(t.Number()),
		fileName: t.Nullable(t.String()),
		downloadUrl: t.Nullable(t.String()),
		errorCode: t.Nullable(ErrorCodeSchema),
		/** The calling profile's pin for this job; the list answers it only with `include=display`. */
		pinned: t.Optional(t.Boolean()),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
		/** Server-owned policy for this job; `status` already carries the lifecycle state. */
		actions: t.Optional(ResourceActionsSchema),
	},
	{ $id: "DownloadJob" },
);

export type DownloadJob = typeof DownloadJobSchema.static;

export type DownloadJobQuery<F extends string = string> = FieldsQuery<F> & { include?: DownloadsListInclude[] | undefined };

/** Storage the profile's finished downloads use; `maxBytes` 0 means no limit. */
export const DownloadQuotaSchema = t.Object(
	{
		usedBytes: t.Integer({ minimum: 0 }),
		maxBytes: t.Integer({ minimum: 0 }),
	},
	{ $id: "DownloadQuota" },
);

export type DownloadQuota = typeof DownloadQuotaSchema.static;

export const MyDownloadsResponseSchema = t.Object(
	{ data: t.Array(DownloadJobSchema), quota: DownloadQuotaSchema },
	{ $id: "MyDownloadsResponse" },
);

export type MyDownloadsResponse = typeof MyDownloadsResponseSchema.static;

/** The `include` values `GET /me/downloads` accepts; every fragment is off by default. */
export const DOWNLOADS_LIST_INCLUDES = ["display"] as const;

export type DownloadsListInclude = (typeof DOWNLOADS_LIST_INCLUDES)[number];

/** `GET /me/downloads` composes the job with its display fields; the pin and these ride only when `include=display` asks for them. */
export const DownloadsListItemSchema = t.Composite(
	[
		DownloadJobSchema,
		t.Object({
			type: t.Optional(t.Union([t.Literal("movie"), t.Literal("series")])),
			mediaType: t.Optional(t.Union([t.Literal("movie"), t.Literal("tv_show"), t.Null()])),
			title: t.Optional(t.String()),
			seasonNumber: t.Optional(t.Union([t.Integer(), t.Null()])),
			episodeNumber: t.Optional(t.Union([t.Integer(), t.Null()])),
			episodeTitle: t.Optional(t.Union([t.String(), t.Null()])),
		}),
	],
	{ $id: "DownloadsListItem" },
);

export type DownloadsListItem = typeof DownloadsListItemSchema.static;

export const DownloadsListQuerySchema = t.Object(
	{
		page: t.Optional(t.IntegerString({ minimum: 1 })),
		limit: t.Optional(t.IntegerString({ minimum: 1 })),
		status: t.Optional(DownloadStatusSchema),
		type: t.Optional(t.Union([t.Literal("movie"), t.Literal("series")])),
		/** `fileName` is kept as an alias for the downloads manager's name-sort key. */
		sortBy: t.Optional(
			t.Union([t.Literal("createdAt"), t.Literal("title"), t.Literal("size"), t.Literal("status"), t.Literal("fileName")]),
		),
		sortOrder: t.Optional(t.Union([t.Literal("asc"), t.Literal("desc")])),
		q: t.Optional(t.String({ minLength: 1, maxLength: 200 })),
	},
	{ $id: "DownloadsListQuery" },
);

export type DownloadsListQuery<F extends string = string> = typeof DownloadsListQuerySchema.static &
	FieldsQuery<F> & { include?: DownloadsListInclude[] | undefined };

/** Server-paged list with the profile's storage quota; the browser never slices it locally. */
export const DownloadsListResponseSchema = t.Object(
	{
		page: t.Integer({ minimum: 1 }),
		limit: t.Integer({ minimum: 1, maximum: 100 }),
		total: t.Nullable(t.Integer({ minimum: 0 })),
		totalPages: t.Integer({ minimum: 0 }),
		hasMore: t.Boolean(),
		data: t.Array(DownloadsListItemSchema),
		quota: DownloadQuotaSchema,
	},
	{ $id: "DownloadsListResponse" },
);

export type DownloadsListResponse = typeof DownloadsListResponseSchema.static;

/** A `GET /me/downloads` page with the caller's field projection applied to each row. */
export type DownloadsListPage<F extends string = string> = Page<SelectFields<DownloadsListItem, F>> & { quota: DownloadQuota };

export const AutoDeletePreviewSchema = t.Object(
	{
		count: t.Integer({ minimum: 0 }),
		retentionDays: t.Integer({ minimum: 0, maximum: 365 }),
	},
	{ $id: "AutoDeletePreview" },
);

export type AutoDeletePreview = typeof AutoDeletePreviewSchema.static;

/**
 * `POST /me/downloads/bulk-cancel`, `bulk-retry` and `bulk-delete` — one bounded action over the profile's jobs.
 * The server owns the 50-id limit and answers `downloads.bulk_too_many` when more are sent, so this schema deliberately
 * carries no count bound; clients pre-validate from that documented error instead, and the server error stays
 * reachable over HTTP rather than being shadowed by route validation.
 */
export const BulkDownloadsBodySchema = t.Object(
	{
		ids: t.Array(t.String({ minLength: 1, maxLength: 64 })),
	},
	{ $id: "BulkDownloadsBody" },
);

export type BulkDownloadsBody = typeof BulkDownloadsBodySchema.static;

export const PinDownloadBodySchema = t.Object({ pinned: t.Boolean() }, { $id: "PinDownloadBody" });

export type PinDownloadBody = typeof PinDownloadBodySchema.static;

export const PinDownloadResultSchema = t.Object({ success: t.Literal(true), pinned: t.Boolean() }, { $id: "PinDownloadResult" });

export type PinDownloadResult = typeof PinDownloadResultSchema.static;

export const SmartDownloadEpisodeSchema = t.Object(
	{
		episodeId: t.String(),
		mediaFileId: t.String(),
		seasonNumber: t.Integer(),
		episodeNumber: t.Integer(),
	},
	{ $id: "SmartDownloadEpisode" },
);

export type SmartDownloadEpisode = typeof SmartDownloadEpisodeSchema.static;

export const SmartDownloadPlanSchema = t.Object(
	{
		metadataId: t.String(),
		total: t.Integer({ minimum: 0 }),
		downloaded: t.Integer({ minimum: 0 }),
		remaining: t.Integer({ minimum: 0 }),
		progress: t.String(),
		queue: t.Array(SmartDownloadEpisodeSchema),
	},
	{ $id: "SmartDownloadPlan" },
);

export type SmartDownloadPlan = typeof SmartDownloadPlanSchema.static;

export const SmartDownloadQueueResponseSchema = BulkResultSchemaWith(
	BulkItemResultSchema,
	{ plan: SmartDownloadPlanSchema },
	"SmartDownloadQueueResponse",
);

export type SmartDownloadQueueResponse = BulkResult & { plan: SmartDownloadPlan };

/** `POST /me/downloads/bulk-create` with `scope: "next-episodes"` — a bounded window of a series' remaining episodes; `dryRun` returns the plan instead of queueing. */
export const SmartDownloadBodySchema = t.Object(
	{
		scope: t.Literal("next-episodes"),
		dryRun: t.Optional(t.Boolean({ description: "Return the smart-download plan without queueing anything." })),
		metadataId: t.String({ minLength: 1, maxLength: 64 }),
		quality: t.Optional(t.String()),
		limit: t.Optional(t.IntegerString({ minimum: 1, maximum: 20 })),
	},
	{ $id: "SmartDownloadBody" },
);

export type SmartDownloadBody = typeof SmartDownloadBodySchema.static;

/** Query of `GET /me/downloads/plan`: the series and how many of its remaining episodes to plan. */
export const DownloadPlanQuerySchema = t.Object(
	{
		metadataId: t.String({ minLength: 1, maxLength: 64 }),
		count: t.Optional(t.IntegerString({ minimum: 1, maximum: 20 })),
	},
	{ $id: "DownloadPlanQuery" },
);

export type DownloadPlanQuery = typeof DownloadPlanQuerySchema.static;

export const PrepareDownloadSchema = t.Object(
	{
		mediaFileId: t.String({ minLength: 1 }),
		quality: t.Optional(t.String()),
	},
	{ $id: "PrepareDownload" },
);

export type PrepareDownload = typeof PrepareDownloadSchema.static;

/** `POST /me/downloads/bulk-create` with `scope: "season"` — every episode of a season is queued; `force` queues a season larger than the free storage. */
export const QueueSeasonDownloadSchema = t.Object(
	{
		scope: t.Literal("season"),
		seasonId: t.String({ minLength: 1, maxLength: 64 }),
		quality: t.Optional(t.String()),
		force: t.Optional(t.Boolean()),
	},
	{ $id: "QueueSeasonDownload" },
);

export type QueueSeasonDownload = typeof QueueSeasonDownloadSchema.static;

/** Body of `POST /me/downloads/bulk-create`: queue many downloads at once by scope. */
export const BulkCreateDownloadsBodySchema = t.Union([QueueSeasonDownloadSchema, SmartDownloadBodySchema], {
	$id: "BulkCreateDownloadsBody",
});

export type BulkCreateDownloadsBody = typeof BulkCreateDownloadsBodySchema.static;

export const AdminDownloadJobSchema = t.Composite(
	[
		DownloadJobSchema,
		t.Object({
			profileId: t.String(),
		}),
	],
	{ $id: "AdminDownloadJob" },
);

export type AdminDownloadJob = typeof AdminDownloadJobSchema.static;

/** Downloads per status across every profile. */
export const AdminDownloadStatusCountsSchema = t.Object(
	{
		pending: t.Integer({ minimum: 0 }),
		processing: t.Integer({ minimum: 0 }),
		completed: t.Integer({ minimum: 0 }),
		failed: t.Integer({ minimum: 0 }),
		cancelled: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminDownloadStatusCounts" },
);

export type AdminDownloadStatusCounts = typeof AdminDownloadStatusCountsSchema.static;

export const AdminDownloadsResponseSchema = t.Object(
	{
		...PaginationMetaSchema.properties,
		data: t.Array(AdminDownloadJobSchema),
		counts: AdminDownloadStatusCountsSchema,
	},
	{ $id: "AdminDownloadsResponse" },
);

/** An admin downloads page with the caller's field projection applied to each row; the status counts always ride in full. */
export type AdminDownloadsResponse<F extends string = string> = Page<SelectFields<AdminDownloadJob, F>> & {
	counts: AdminDownloadStatusCounts;
};
