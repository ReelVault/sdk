import { Type } from "@sinclair/typebox";
import { CatalogMediaTypeSchema } from "./providers";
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

export const PlaybackProgressItemSchema = t.Object(
	{
		mediaFileId: t.String(),
		position: t.Number({ minimum: 0 }),
		duration: t.Number({ minimum: 0 }),
		completed: t.Boolean(),
		audioStreamIndex: t.Optional(t.Union([t.Nullable(t.Integer({ minimum: 0 })), t.Undefined()])),
		subtitleId: t.Optional(t.Union([t.Nullable(t.String()), t.Undefined()])),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "PlaybackProgressItem" },
);

export type PlaybackProgressItem = typeof PlaybackProgressItemSchema.static;

export const PlaybackStatusSchema = t.Union([t.Literal("unwatched"), t.Literal("in_progress"), t.Literal("watched")], {
	$id: "PlaybackStatus",
});

export const PlaybackItemStatusSchema = t.Object(
	{
		status: PlaybackStatusSchema,
		progress: t.Nullable(PlaybackProgressItemSchema),
	},
	{ $id: "PlaybackItemStatus" },
);

export type PlaybackItemStatus = typeof PlaybackItemStatusSchema.static;

export const MetadataPlaybackProgressSchema = t.Composite(
	[
		PlaybackItemStatusSchema,
		t.Object({
			// Per-media-file playback status (watched/in_progress/unwatched + progress)
			// for every file of this title, resolved server-side so clients don't
			// re-derive it from the episodes map.
			fileProgress: t.Record(t.String(), PlaybackItemStatusSchema),
			completedEpisodes: t.Integer({ minimum: 0 }),
			totalEpisodes: t.Integer({ minimum: 0 }),
			episodes: t.Record(t.String(), PlaybackItemStatusSchema),
		}),
	],
	{ $id: "MetadataPlaybackProgress" },
);

export type MetadataPlaybackProgress = typeof MetadataPlaybackProgressSchema.static;

/** Keys accepted by the server-side sort of `GET /me/continue-watching`. */
export const ContinueWatchingSortBySchema = t.Union(
	[t.Literal("lastWatched"), t.Literal("title"), t.Literal("addedAt"), t.Literal("pinned")],
	{ $id: "ContinueWatchingSortBy" },
);

export type ContinueWatchingSortBy = typeof ContinueWatchingSortBySchema.static;

export const ContinueWatchingSortOrderSchema = t.Union([t.Literal("asc"), t.Literal("desc")], { $id: "ContinueWatchingSortOrder" });

export type ContinueWatchingSortOrder = typeof ContinueWatchingSortOrderSchema.static;

/** Sorting parameters of the continue-watching row. */
export const ContinueWatchingSortingSchema = t.Object(
	{
		sortBy: t.Optional(ContinueWatchingSortBySchema),
		sortOrder: t.Optional(ContinueWatchingSortOrderSchema),
	},
	{ $id: "ContinueWatchingSorting" },
);

export type ContinueWatchingSorting = typeof ContinueWatchingSortingSchema.static;

/** `GET /me/continue-watching`: sorting, page size and the paused-title flag. */
export const ContinueWatchingQuerySchema = t.Composite(
	[
		ContinueWatchingSortingSchema,
		t.Object({
			limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
			includeDismissed: t.Optional(t.Boolean()),
		}),
	],
	{ $id: "ContinueWatchingQuery" },
);

export type ContinueWatchingQuery = typeof ContinueWatchingQuerySchema.static;
export const ContinueWatchingItemMetadataSchema = t.Object(
	{
		id: t.String(),
		title: t.String(),
		type: CatalogMediaTypeSchema,
	},
	{ $id: "ContinueWatchingItemMetadata" },
);

export type ContinueWatchingItemMetadata = typeof ContinueWatchingItemMetadataSchema.static;

export const ContinueWatchingItemEpisodeSchema = t.Object(
	{
		title: t.Nullable(t.String()),
		episodeNumber: t.Integer(),
		seasonNumber: t.Integer(),
		absoluteNumber: t.Nullable(t.Integer()),
	},
	{ $id: "ContinueWatchingItemEpisode" },
);

export type ContinueWatchingItemEpisode = typeof ContinueWatchingItemEpisodeSchema.static;

export const ContinueWatchingItemSchema = t.Object(
	{
		mediaFileId: t.String(),
		metadata: ContinueWatchingItemMetadataSchema,
		backdropId: t.Nullable(t.String()),
		/** Version of the backdrop image — feeds the client's image cache key. */
		backdropUpdatedAt: t.Nullable(t.Date()),
		episode: t.Nullable(ContinueWatchingItemEpisodeSchema),
		position: t.Number({ minimum: 0 }),
		duration: t.Number({ minimum: 0 }),
		progressPercent: t.Number({ minimum: 0, maximum: 100 }),
		audioStreamIndex: t.Optional(t.Nullable(t.Integer({ minimum: 0 }))),
		subtitleId: t.Optional(t.Nullable(t.String())),
		/** Pin state of the title for the active profile. */
		pinned: t.Boolean(),
		/** Set when the title is paused; present only for responses that include dismissed titles. */
		dismissedAt: t.Optional(t.Nullable(t.String())),
	},
	{ $id: "ContinueWatchingItem" },
);

export type ContinueWatchingItem = typeof ContinueWatchingItemSchema.static;

export const ContinueWatchingResponseSchema = t.Object(
	{
		data: t.Array(ContinueWatchingItemSchema),
	},
	{ $id: "ContinueWatchingResponse" },
);

export type ContinueWatchingResponse = typeof ContinueWatchingResponseSchema.static;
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

export const SmartPlaySuggestionSchema = t.Object(
	{
		type: t.Union([t.Literal("continue"), t.Literal("next_episode"), t.Literal("new")]),
		mediaFileId: t.String(),
		audioStreamIndex: t.Optional(t.Nullable(t.Integer())),
		subtitleId: t.Optional(t.Nullable(t.String())),
		/** Optional display metadata — series suggestions carry these so the player can label the next episode. */
		seasonNumber: t.Optional(t.Number()),
		episodeNumber: t.Optional(t.Number()),
		episodeTitle: t.Optional(t.String()),
		seriesTitle: t.Optional(t.String()),
		year: t.Optional(t.Number()),
	},
	{ $id: "SmartPlaySuggestion" },
);

export type SmartPlaySuggestion = typeof SmartPlaySuggestionSchema.static;

export const SmartPlayResponseSchema = t.Object(
	{
		suggestion: t.Nullable(SmartPlaySuggestionSchema),
		/** Number of specials of the title; older servers omit it. */
		specialsCount: t.Optional(t.Integer()),
	},
	{ $id: "SmartPlayResponse" },
);
export const BatchSmartPlayResponseSuggestionsItemSchema = t.Object(
	{
		metadataId: t.String(),
		suggestion: t.Nullable(SmartPlaySuggestionSchema),
		inWatchlist: t.Boolean(),
	},
	{ $id: "BatchSmartPlayResponseSuggestionsItem" },
);

export type BatchSmartPlayResponseSuggestionsItem = typeof BatchSmartPlayResponseSuggestionsItemSchema.static;

/** `GET /me/playback-suggestions?metadataIds=` — one call for grids/rails of cards. */
export const BatchSmartPlayResponseSchema = t.Object(
	{
		suggestions: t.Array(BatchSmartPlayResponseSuggestionsItemSchema),
	},
	{ $id: "BatchSmartPlayResponse" },
);

export type BatchSmartPlayResponse = typeof BatchSmartPlayResponseSchema.static;

export type SmartPlayResponse = typeof SmartPlayResponseSchema.static;
