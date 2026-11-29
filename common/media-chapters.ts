import { t } from "elysia";

/** A container chapter, distinct from the intro/credits/highlight markers. */
export const MediaChapterSchema = t.Object({
	id: t.String(),
	title: t.Nullable(t.String()),
	startSeconds: t.Number({ minimum: 0 }),
	endSeconds: t.Number({ minimum: 0 }),
	index: t.Integer({ minimum: 0 }),
});

export type MediaChapter = typeof MediaChapterSchema.static;

/** `GET /media-files/:id/chapters` returns the list directly, in playback order. */
export const MediaChapterListSchema = t.Array(MediaChapterSchema, { maxItems: 500 });

export type MediaChapterList = typeof MediaChapterListSchema.static;

/** On the playback view the field is absent when the file has no chapters. */
export const MediaChaptersResponseSchema = t.Object({
	chapters: t.Optional(MediaChapterListSchema),
});

export type MediaChaptersResponse = typeof MediaChaptersResponseSchema.static;

export const SubtitleDelayMsSchema = t.Integer({ minimum: -10_000, maximum: 10_000 });

export type SubtitleDelayMs = typeof SubtitleDelayMsSchema.static;

export const SubtitleDelayBodySchema = t.Object({ delayMs: SubtitleDelayMsSchema });

export type SubtitleDelayBody = typeof SubtitleDelayBodySchema.static;

export const MediaSubtitleDelayResponseSchema = t.Object({
	mediaFileId: t.String(),
	subtitleDelayMs: SubtitleDelayMsSchema,
});

export type MediaSubtitleDelayResponse = typeof MediaSubtitleDelayResponseSchema.static;

export const SeriesSubtitleDelayResponseSchema = t.Object({
	metadataId: t.String(),
	subtitleDelayMs: SubtitleDelayMsSchema,
});

export type SeriesSubtitleDelayResponse = typeof SeriesSubtitleDelayResponseSchema.static;

/** Added to playback view and session responses so the player can apply the saved shift. */
export const SubtitleDelayFieldSchema = t.Object({ subtitleDelayMs: SubtitleDelayMsSchema });

export type SubtitleDelayField = typeof SubtitleDelayFieldSchema.static;

export const SegmentTypeSchema = t.Union([
	t.Literal("intro"),
	t.Literal("credits"),
	t.Literal("recap"),
	t.Literal("preview"),
	t.Literal("chapter"),
	t.Literal("highlight"),
]);

export type SegmentType = typeof SegmentTypeSchema.static;

export const SegmentModeSchema = t.Union([t.Literal("auto"), t.Literal("ask"), t.Literal("never")]);

export type SegmentMode = typeof SegmentModeSchema.static;

export const SegmentModesSchema = t.Object({
	intro: SegmentModeSchema,
	credits: SegmentModeSchema,
	recap: SegmentModeSchema,
	preview: SegmentModeSchema,
	chapter: SegmentModeSchema,
	highlight: SegmentModeSchema,
});

export type SegmentModes = typeof SegmentModesSchema.static;

export const SegmentDecisionSchema = t.Object({
	markerId: t.String(),
	type: SegmentTypeSchema,
	mode: SegmentModeSchema,
	autoSkip: t.Boolean(),
	offer: t.Boolean(),
});

export type SegmentDecision = typeof SegmentDecisionSchema.static;

/** Player decisions sent with the playback view. */
export const SegmentDecisionViewSchema = t.Object({
	segments: t.Array(SegmentDecisionSchema),
	segmentModes: SegmentModesSchema,
});

export type SegmentDecisionView = typeof SegmentDecisionViewSchema.static;

export const SessionSegmentModesSchema = t.Object({ segmentModes: SegmentModesSchema });

export type SessionSegmentModes = typeof SessionSegmentModesSchema.static;
