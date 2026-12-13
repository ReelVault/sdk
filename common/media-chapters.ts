import { t } from "./schema-t";

/** A container chapter, distinct from the intro/credits/highlight markers. */
export const MediaChapterSchema = t.Object(
	{
		id: t.String(),
		title: t.Nullable(t.String()),
		startSeconds: t.Number({ minimum: 0 }),
		endSeconds: t.Number({ minimum: 0 }),
		index: t.Integer({ minimum: 0 }),
	},
	{ $id: "MediaChapter" },
);

export type MediaChapter = typeof MediaChapterSchema.static;

/** `GET /media-files/:id/chapters` returns the list directly, in playback order. */
export const MediaChapterListSchema = t.Array(MediaChapterSchema, { $id: "MediaChapterList", maxItems: 500 });

export type MediaChapterList = typeof MediaChapterListSchema.static;

/** On the playback view the field is absent when the file has no chapters. */
export const MediaChaptersResponseSchema = t.Object(
	{
		chapters: t.Optional(MediaChapterListSchema),
	},
	{ $id: "MediaChaptersResponse" },
);

export type MediaChaptersResponse = typeof MediaChaptersResponseSchema.static;

export const SubtitleDelayMsSchema = t.Integer({ minimum: -10_000, maximum: 10_000, $id: "SubtitleDelayMs" });

export type SubtitleDelayMs = typeof SubtitleDelayMsSchema.static;

/** One profile's saved settings for one media file; `subtitleDelayMs` is the effective shift (file override, series, or 0). */
export const MediaFilePreferencesSchema = t.Object(
	{
		mediaFileId: t.String(),
		subtitleDelayMs: SubtitleDelayMsSchema,
		/** The track the profile last picked for the title; read-only here, saved by playback. */
		audioLanguage: t.Nullable(t.String()),
		subtitleLanguage: t.Nullable(t.String()),
	},
	{ $id: "MediaFilePreferences" },
);

export type MediaFilePreferences = typeof MediaFilePreferencesSchema.static;

/** Merge-patch body: `subtitleDelayMs: null` removes the file override so it falls back to its series. */
export const UpdateMediaFilePreferencesBodySchema = t.Object(
	{ subtitleDelayMs: t.Optional(t.Union([SubtitleDelayMsSchema, t.Null()])) },
	{ $id: "UpdateMediaFilePreferencesBody" },
);

export type UpdateMediaFilePreferencesBody = typeof UpdateMediaFilePreferencesBodySchema.static;

/** Added to playback view and session responses so the player can apply the saved shift. */
export const SubtitleDelayFieldSchema = t.Object({ subtitleDelayMs: SubtitleDelayMsSchema }, { $id: "SubtitleDelayField" });

export type SubtitleDelayField = typeof SubtitleDelayFieldSchema.static;

export const SegmentTypeSchema = t.Union(
	[t.Literal("intro"), t.Literal("credits"), t.Literal("recap"), t.Literal("preview"), t.Literal("chapter"), t.Literal("highlight")],
	{ $id: "SegmentType" },
);

export type SegmentType = typeof SegmentTypeSchema.static;

export const SegmentModeSchema = t.Union([t.Literal("auto"), t.Literal("ask"), t.Literal("never")], { $id: "SegmentMode" });

export type SegmentMode = typeof SegmentModeSchema.static;

export const SegmentModesSchema = t.Object(
	{
		intro: SegmentModeSchema,
		credits: SegmentModeSchema,
		recap: SegmentModeSchema,
		preview: SegmentModeSchema,
		chapter: SegmentModeSchema,
		highlight: SegmentModeSchema,
	},
	{ $id: "SegmentModes" },
);

export type SegmentModes = typeof SegmentModesSchema.static;

export const SegmentDecisionSchema = t.Object(
	{
		markerId: t.String(),
		type: SegmentTypeSchema,
		mode: SegmentModeSchema,
		autoSkip: t.Boolean(),
		offer: t.Boolean(),
	},
	{ $id: "SegmentDecision" },
);

export type SegmentDecision = typeof SegmentDecisionSchema.static;

/** Player decisions sent with the playback view. */
export const SegmentDecisionViewSchema = t.Object(
	{
		segments: t.Array(SegmentDecisionSchema),
		segmentModes: SegmentModesSchema,
	},
	{ $id: "SegmentDecisionView" },
);

export type SegmentDecisionView = typeof SegmentDecisionViewSchema.static;

export const SessionSegmentModesSchema = t.Object({ segmentModes: SegmentModesSchema }, { $id: "SessionSegmentModes" });

export type SessionSegmentModes = typeof SessionSegmentModesSchema.static;
