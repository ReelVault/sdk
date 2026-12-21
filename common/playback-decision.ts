import { Type } from "@sinclair/typebox";

import { t } from "./schema-t";

export const PlaybackModeSchema = t.Union([t.Literal("direct-stream"), t.Literal("transcode")], { $id: "PlaybackMode" });

export const PlaybackReasonSchema = t.Object(
	{
		code: t.String(),
		params: t.Optional(t.Record(t.String(), t.Union([t.String(), t.Number(), t.Boolean(), t.Null()]))),
	},
	{ $id: "PlaybackReason" },
);

export const PlaybackReasonsSchema = t.Object({ video: PlaybackReasonSchema, audio: PlaybackReasonSchema }, { $id: "PlaybackReasons" });

/**
 * Decision negotiated at session creation. Mirrors `PlaybackDecision` in
 * `stream.types.ts`; `videoStreamIndex` is the global FFmpeg index of the
 * selected video stream so the encoder maps the same stream the decision used.
 */
export const PlaybackDecisionSchema = t.Object(
	{
		mode: PlaybackModeSchema,
		videoTranscode: t.Boolean(),
		audioTranscode: t.Boolean(),
		videoCodec: t.Optional(t.Nullable(t.String())),
		/** Requested video bitrate cap in kbps. */
		videoBitrateKbps: t.Optional(t.Number({ minimum: 0 })),
		forceSoftware: t.Optional(t.Boolean()),
		tonemap: t.Optional(t.Boolean()),
		hdrPassthrough: t.Optional(t.Boolean()),
		tonemapTransfer: t.Optional(t.Nullable(t.String())),
		videoStreamIndex: t.Optional(Type.Integer({ minimum: 0 })),
		audioStreamIndex: t.Optional(t.Integer({ minimum: 0 })),
		audioChannels: t.Optional(t.Integer({ minimum: 0 })),
		reason: t.String(),
		reasons: t.Optional(PlaybackReasonsSchema),
		formatName: t.Optional(t.Nullable(t.String())),
		durationSeconds: t.Optional(t.Nullable(t.Number({ minimum: 0 }))),
		sourceFps: t.Optional(t.Nullable(t.Number({ exclusiveMinimum: 0 }))),
	},
	{ $id: "PlaybackDecision" },
);

export type PlaybackDecisionContract = typeof PlaybackDecisionSchema.static;

export const StreamSeekResponseSchema = t.Object(
	{
		position: t.Number({ minimum: 0 }),
		startTime: t.Number({ minimum: 0 }),
		reusedBuffer: t.Boolean(),
	},
	{ $id: "StreamSeekResponse" },
);

export type StreamSeekResponse = typeof StreamSeekResponseSchema.static;

export const TranscodeRangeSchema = t.Object(
	{
		startTime: t.Number({ minimum: 0 }),
		endTime: t.Number({ minimum: 0 }),
		startSegment: t.Integer({ minimum: 0 }),
		endSegment: t.Integer({ minimum: 0 }),
		segmentCount: t.Integer({ minimum: 1 }),
	},
	{ $id: "TranscodeRange" },
);

export type TranscodeRange = typeof TranscodeRangeSchema.static;

/** How far the server has transcoded or remuxed the file, not how far the player has buffered. */
export const TranscodeProgressResponseSchema = t.Object(
	{
		sessionId: t.String(),
		mediaFileId: t.String(),
		state: t.Union([t.Literal("pending"), t.Literal("transcoding"), t.Literal("completed")]),
		active: t.Boolean(),
		segmentDuration: t.Number({ exclusiveMinimum: 0 }),
		segments: t.Integer({ minimum: 0 }),
		transcodedSeconds: t.Number({ minimum: 0 }),
		transcodedUntil: t.Number({ minimum: 0 }),
		duration: t.Nullable(t.Number({ minimum: 0 })),
		remainingSeconds: t.Nullable(t.Number({ minimum: 0 })),
		progressPercent: t.Nullable(t.Number({ minimum: 0, maximum: 100 })),
		ranges: t.Array(TranscodeRangeSchema),
	},
	{ $id: "TranscodeProgressResponse" },
);

export type TranscodeProgressResponse = typeof TranscodeProgressResponseSchema.static;
