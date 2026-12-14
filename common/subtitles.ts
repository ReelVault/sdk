import { SortQuerySchema } from "@sdk/common/contract/sorting";
import { BulkRefreshItemSchema } from "./bulk-refresh";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";
import { SubtitleTrackFlagProperties } from "./subtitle-entity.types";

/** `POST /subtitles/bulk-delete` — at most 200 subtitle ids per request. */
export const BulkSubtitleDeleteSchema = t.Object(
	{
		ids: t.Array(t.String({ minLength: 1, maxLength: 64 }), { minItems: 1, maxItems: 200 }),
	},
	{ $id: "BulkSubtitleDelete" },
);

export type BulkSubtitleDelete = typeof BulkSubtitleDeleteSchema.static;

/** One outcome per subtitle id: `code` is set only when that subtitle was not deleted. */
export const BulkSubtitleDeleteResultSchema = t.Object(
	{
		results: t.Array(BulkRefreshItemSchema),
	},
	{ $id: "BulkSubtitleDeleteResult" },
);

export type BulkSubtitleDeleteResult = typeof BulkSubtitleDeleteResultSchema.static;

export const SubtitleTypeSchema = t.Union([t.Literal("embedded"), t.Literal("external")], { $id: "SubtitleType" });

export type SubtitleType = typeof SubtitleTypeSchema.static;

export const SubtitleSchema = t.Object(
	{
		id: t.String(),
		mediaFileId: t.String(),
		language: t.String(),
		label: t.Nullable(t.String()),
		format: t.String(),
		type: SubtitleTypeSchema,
		streamIndex: t.Nullable(t.Integer()),
		contentUrl: t.Optional(t.String()),
		/** `false` for image-based embedded tracks (PGS, VobSub): they cannot be served as text. */
		extractable: t.Optional(t.Boolean()),
		...SubtitleTrackFlagProperties,
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Subtitle" },
);

export type Subtitle = typeof SubtitleSchema.static;

export const CreateSubtitleRequestSchema = t.Object(
	{
		mediaFileId: t.String(),
		language: t.String(),
		label: t.Optional(t.String()),
		format: t.String(),
		type: t.Optional(SubtitleTypeSchema),
		sourcePath: t.Optional(t.String({ minLength: 1 })),
		streamIndex: t.Optional(t.IntegerString({ minimum: 0 })),
		isDefault: t.Optional(t.Boolean()),
		isForced: t.Optional(t.Boolean()),
		isHearingImpaired: t.Optional(t.Boolean()),
	},
	{ $id: "CreateSubtitleRequest" },
);

export type CreateSubtitleRequest = typeof CreateSubtitleRequestSchema.static;

export const UpdateSubtitleRequestSchema = t.Partial(CreateSubtitleRequestSchema, { $id: "UpdateSubtitleRequest" });

export type UpdateSubtitleRequest = typeof UpdateSubtitleRequestSchema.static;

export const SubtitleFiltersSchema = t.Object(
	{
		/** Text search over the label, the language and the media file id. */
		q: t.Optional(t.String({ maxLength: 200 })),
		mediaFileId: t.Optional(t.String()),
		language: t.Optional(t.String()),
		label: t.Optional(t.String()),
		format: t.Optional(t.String()),
		type: t.Optional(SubtitleTypeSchema),
		streamIndex: t.Optional(t.IntegerString({ minimum: 0 })),
		isDefault: t.Optional(t.Boolean()),
		isForced: t.Optional(t.Boolean()),
	},
	{ $id: "SubtitleFilters" },
);

export type SubtitleFilters = typeof SubtitleFiltersSchema.static;

export const SubtitleSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(
				t.Union([
					t.Literal("language"),
					t.Literal("label"),
					t.Literal("format"),
					t.Literal("type"),
					t.Literal("streamIndex"),
					t.Literal("isDefault"),
					t.Literal("isForced"),
					t.Literal("createdAt"),
					t.Literal("updatedAt"),
				]),
			),
		}),
	],
	{ $id: "SubtitleSorting" },
);

export type SubtitleSorting = typeof SubtitleSortingSchema.static;

export const SubtitleProviderStatusSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		version: t.String(),
		pluginId: t.String(),
	},
	{ $id: "SubtitleProviderStatus" },
);

export type SubtitleProviderStatus = typeof SubtitleProviderStatusSchema.static;

/** A registered subtitle provider with the admin's switch: an off provider is not searched or downloaded from. */
export const SubtitleProviderInfoSchema = t.Intersect([SubtitleProviderStatusSchema, t.Object({ enabled: t.Boolean() })], {
	$id: "SubtitleProviderInfo",
});

export type SubtitleProviderInfo = typeof SubtitleProviderInfoSchema.static;

export const SubtitleProviderSearchRequestSchema = t.Object(
	{
		mediaFileId: t.String(),
		languages: t.Optional(t.Array(t.String({ minLength: 2, maxLength: 16 }), { maxItems: 20 })),
	},
	{ $id: "SubtitleProviderSearchRequest" },
);

export type SubtitleProviderSearchRequest = typeof SubtitleProviderSearchRequestSchema.static;

/** Query of `GET /lookup/subtitles`; `language` is one code or a comma-separated list. */
export const SubtitleLookupQuerySchema = t.Object(
	{
		mediaFileId: t.String({ description: "Media file to find subtitles for." }),
		language: t.Optional(t.String({ minLength: 2, maxLength: 200, description: "Language code, or several separated by commas." })),
	},
	{ $id: "SubtitleLookupQuery" },
);

export type SubtitleLookupQuery = typeof SubtitleLookupQuerySchema.static;

export const SubtitleProviderSearchResultSchema = t.Object(
	{
		id: t.String(),
		language: t.String(),
		label: t.Optional(t.String()),
		format: t.String(),
		isForced: t.Optional(t.Boolean()),
		isHearingImpaired: t.Optional(t.Boolean()),
	},
	{ $id: "SubtitleProviderSearchResult" },
);

export const SubtitleProviderSearchResponseSchema = t.Object(
	{
		providerId: t.String(),
		results: t.Array(SubtitleProviderSearchResultSchema),
	},
	{ $id: "SubtitleProviderSearchResponse" },
);

export type SubtitleProviderSearchResponse = typeof SubtitleProviderSearchResponseSchema.static;

export const SubtitleProviderDownloadRequestSchema = t.Object(
	{
		mediaFileId: t.String(),
		providerId: t.String(),
		resultId: t.String(),
	},
	{ $id: "SubtitleProviderDownloadRequest" },
);

export type SubtitleProviderDownloadRequest = typeof SubtitleProviderDownloadRequestSchema.static;
