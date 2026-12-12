import { SortQuerySchema } from "@sdk/common/sorting";
import { t } from "elysia";
import { BulkRefreshItemSchema } from "./bulk-refresh";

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
		isDefault: t.Boolean(),
		isForced: t.Boolean(),
		isHearingImpaired: t.Boolean(),
		/** Machine-translated track; older servers omit it. */
		machineTranslated: t.Optional(t.Boolean()),
		/** Only the foreign-language parts carry subtitles; older servers omit it. */
		foreignPartsOnly: t.Optional(t.Boolean()),
		/** Frame rate of an image-based track, null when unknown; older servers omit it. */
		fps: t.Optional(t.Nullable(t.Number())),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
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
		streamIndex: t.Optional(t.Integer({ minimum: 0 })),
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
		streamIndex: t.Optional(t.Integer({ minimum: 0 })),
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
		subtitleId: t.String(),
	},
	{ $id: "SubtitleProviderDownloadRequest" },
);

export type SubtitleProviderDownloadRequest = typeof SubtitleProviderDownloadRequestSchema.static;
