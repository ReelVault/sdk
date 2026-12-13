import { PlaybackModeSchema, PlaybackReasonsSchema } from "./playback-decision";
import { t } from "./schema-t";

/** How a session renders HDR source material: tone-mapped to SDR, passed through, or the device cannot. */
export const HdrStatusSchema = t.Union([t.Literal("toneMapped"), t.Literal("direct"), t.Literal("unsupportedDevice")], {
	$id: "HdrStatus",
});

export type HdrStatus = typeof HdrStatusSchema.static;

/** The extra audio filters present on the running transcode, and why they were applied. */
export const AudioFilterReasonSchema = t.Union(
	[t.Literal("none"), t.Literal("center_weighted_downmix"), t.Literal("loudnorm"), t.Literal("center_weighted_downmix+loudnorm")],
	{ $id: "AudioFilterReason" },
);

export type AudioFilterReason = typeof AudioFilterReasonSchema.static;

export const PlaybackDiagnosticsSourceSchema = t.Object(
	{
		container: t.Nullable(t.String()),
		sizeBytes: t.Nullable(t.Number({ minimum: 0 })),
		duration: t.Nullable(t.Number({ minimum: 0 })),
		bitrateKbps: t.Nullable(t.Number({ minimum: 0 })),
		videoCodec: t.Nullable(t.String()),
		videoProfile: t.Nullable(t.String()),
		width: t.Nullable(t.Integer({ minimum: 0 })),
		height: t.Nullable(t.Integer({ minimum: 0 })),
		aspectRatio: t.Nullable(t.String()),
		frameRate: t.Nullable(t.String()),
		pixelFormat: t.Nullable(t.String()),
		/** Probed color range of the video stream; older servers omit it. */
		colorRange: t.Optional(t.Nullable(t.String())),
		audioStreamIndex: t.Nullable(t.Integer({ minimum: 0 })),
		audioCodec: t.Nullable(t.String()),
		audioChannels: t.Nullable(t.Integer({ minimum: 0 })),
		audioChannelLayout: t.Nullable(t.String()),
		audioLanguage: t.Nullable(t.String()),
		audioTitle: t.Nullable(t.String()),
		audioBitrateKbps: t.Nullable(t.Number({ minimum: 0 })),
	},
	{ $id: "PlaybackDiagnosticsSource" },
);

export type PlaybackDiagnosticsSource = typeof PlaybackDiagnosticsSourceSchema.static;

export const PlaybackDiagnosticsSessionSchema = t.Object(
	{
		operationId: t.Optional(t.String()),
		mode: PlaybackModeSchema,
		videoTranscode: t.Boolean(),
		audioTranscode: t.Boolean(),
		videoEncoder: t.String(),
		audioEncoder: t.String(),
		targetVideoBitrateKbps: t.Nullable(t.Number({ minimum: 0 })),
		hwaccel: t.String(),
		tonemapped: t.Optional(t.Boolean()),
		toneMapMethod: t.Optional(t.Union([t.Literal("tonemapx"), t.Literal("zscale"), t.Literal("none")])),
		/** HDR rendition of this session; older servers omit it. */
		hdrStatus: t.Optional(HdrStatusSchema),
		/** Audio filters applied by the running transcode; older servers omit it. */
		audioFilters: t.Optional(t.String()),
		/** Why those audio filters were applied; older servers omit it. */
		audioFilterReason: t.Optional(AudioFilterReasonSchema),
		reasons: PlaybackReasonsSchema,
		startTime: t.Number({ minimum: 0 }),
		startedAt: t.String({ format: "date-time" }),
		lastActivityAt: t.String({ format: "date-time" }),
		processId: t.Nullable(t.Integer()),
		processExitCode: t.Nullable(t.Integer()),
		/** ffmpeg encode position/speed from the transcode progress monitor. */
		encodePositionSeconds: t.Nullable(t.Number({ minimum: 0 })),
		encodePercent: t.Nullable(t.Number({ minimum: 0, maximum: 100 })),
		encodeSpeed: t.Nullable(t.String()),
	},
	{ $id: "PlaybackDiagnosticsSession" },
);

export type PlaybackDiagnosticsSession = typeof PlaybackDiagnosticsSessionSchema.static;

export const PlaybackDiagnosticsBufferSchema = t.Object(
	{
		state: t.Union([t.Literal("pending"), t.Literal("transcoding"), t.Literal("completed")]),
		active: t.Boolean(),
		bufferedSeconds: t.Number({ minimum: 0 }),
		bufferedUntil: t.Number({ minimum: 0 }),
		segments: t.Integer({ minimum: 0 }),
		segmentDuration: t.Number({ exclusiveMinimum: 0 }),
		progressPercent: t.Nullable(t.Number({ minimum: 0, maximum: 100 })),
	},
	{ $id: "PlaybackDiagnosticsBuffer" },
);

export type PlaybackDiagnosticsBuffer = typeof PlaybackDiagnosticsBufferSchema.static;

export const PlaybackDiagnosticsSchema = t.Object(
	{
		mediaFileId: t.String(),
		source: PlaybackDiagnosticsSourceSchema,
		session: t.Nullable(PlaybackDiagnosticsSessionSchema),
		buffer: t.Nullable(PlaybackDiagnosticsBufferSchema),
	},
	{ $id: "PlaybackDiagnostics" },
);

export type PlaybackDiagnostics = typeof PlaybackDiagnosticsSchema.static;

export const StreamHeartbeatResponseSchema = t.Object(
	{
		status: t.Literal("ok"),
		sessionId: t.String(),
		timestamp: t.String({ format: "date-time" }),
		/** Session entity state — a finished process (EOF) is healthy; only `ended` sessions require a reconnect. */
		state: t.Union([t.Literal("creating"), t.Literal("active"), t.Literal("ending")]),
		/** How many FFmpeg processes have run inside this session (seek/quality restarts included). */
		generation: t.Integer({ minimum: 0 }),
	},
	{ $id: "StreamHeartbeatResponse" },
);

export type StreamHeartbeatResponse = typeof StreamHeartbeatResponseSchema.static;
