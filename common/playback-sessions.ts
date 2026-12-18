import type { FieldsQuery, SelectFields } from "./contract/fields";
import { MediaChaptersResponseSchema, SessionSegmentModesSchema, SubtitleDelayFieldSchema } from "./media-chapters";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";
import type { PlaybackDiagnostics, TranscodeProgressResponse } from "./stream";
import {
	HdrStatusSchema,
	PlaybackDiagnosticsSchema,
	PlaybackModeSchema,
	PlaybackReasonsSchema,
	TranscodeProgressResponseSchema,
} from "./stream";
import { SubtitleTypeSchema } from "./subtitles";

// Optional fields accept null as well as undefined — the server normalizes
// null to "absent" so clients can pass their raw state without pre-validation.
export const CreatePlaybackSessionSchema = t.Object(
	{
		mediaFileId: t.String({ minLength: 1 }),
		videoCodecs: t.Optional(t.Nullable(t.Array(t.String({ minLength: 1, maxLength: 64 }), { maxItems: 32 }))),
		audioCodecs: t.Optional(t.Nullable(t.Array(t.String({ minLength: 1, maxLength: 64 }), { maxItems: 32 }))),
		maxBitrate: t.Optional(t.Nullable(t.Number({ minimum: 250, maximum: 20_000 }))),
		hdrTransfers: t.Optional(t.Nullable(t.Array(t.String({ minLength: 4, maxLength: 16 }), { maxItems: 8 }))),
		/** Ask for an SDR rendition on this session only, even on an HDR-capable device. */
		forceSdr: t.Optional(t.Boolean()),
		audioStreamIndex: t.Optional(t.Nullable(t.IntegerString({ minimum: 0 }))),
		audioLanguage: t.Optional(t.Nullable(t.String({ minLength: 2, maxLength: 16 }))),
		subtitleLanguage: t.Optional(t.Nullable(t.String({ minLength: 2, maxLength: 16 }))),
		subtitlesEnabled: t.Optional(t.Nullable(t.Boolean())),
		forcedSubtitlesOnly: t.Optional(t.Nullable(t.Boolean())),
	},
	{ $id: "CreatePlaybackSession", additionalProperties: false },
);

export type CreatePlaybackSession = typeof CreatePlaybackSessionSchema.static;

/** Request body of `POST /playback-sessions/:sessionId/heartbeat` — optional
 * piggy-backed playback progress saves the client a second request per interval. */
export const HeartbeatBodySchema = t.Object(
	{
		position: t.Optional(t.Nullable(t.Number({ minimum: 0 }))),
		audioStreamIndex: t.Optional(t.Nullable(t.IntegerString({ minimum: 0 }))),
		subtitleId: t.Optional(t.Nullable(t.String())),
		duration: t.Optional(t.Nullable(t.Number({ minimum: 0 }))),
		isPaused: t.Optional(t.Nullable(t.Boolean())),
	},
	{ $id: "HeartbeatBody" },
);

/**
 * The heartbeat body as callers build it: like the schema's static type, but
 * explicit `undefined` is accepted as an absent field, so raw player state
 * needs no cleaning under `exactOptionalPropertyTypes`.
 */
export type HeartbeatBody = {
	[K in keyof typeof HeartbeatBodySchema.static]?: (typeof HeartbeatBodySchema.static)[K] | undefined;
};

export const PlaybackSessionSchema = t.Object(
	{
		operationId: t.String(),
		mode: PlaybackModeSchema,
		sessionId: t.String(),
		reasons: PlaybackReasonsSchema,
		audioStreamIndex: t.Nullable(t.Integer({ minimum: 0 })),
		subtitleLanguage: t.Nullable(t.String()),
		subtitlesEnabled: t.Boolean(),
		forcedSubtitlesOnly: t.Boolean(),
		subtitleId: t.Nullable(t.String()),
		subtitleStreamIndex: t.Nullable(t.Integer({ minimum: 0 })),
		subtitleType: t.Nullable(SubtitleTypeSchema),
		/** How often the client sends a heartbeat; clients fall back to their own default when it is absent. */
		heartbeatIntervalMs: t.Optional(t.Integer({ minimum: 1000 })),
	},
	{ $id: "PlaybackSession" },
);

export type PlaybackSession = typeof PlaybackSessionSchema.static;

/**
 * In-session switch body: only the fields the player can change mid-viewing.
 * `subtitleId: null` turns subtitles off; a missing field keeps the current value.
 */
export const SwitchPlaybackSessionBodySchema = t.Object(
	{
		qualityProfile: t.Optional(t.Union([t.Literal("lan"), t.Literal("wan")])),
		maxBitrateKbps: t.Optional(t.IntegerString({ minimum: 1 })),
		audioStreamIndex: t.Optional(t.IntegerString({ minimum: 0 })),
		subtitleId: t.Optional(t.Nullable(t.String({ minLength: 1 }))),
	},
	{ $id: "SwitchPlaybackSessionBody" },
);

export type SwitchPlaybackSessionBody = typeof SwitchPlaybackSessionBodySchema.static;

/** Reported on a created or switched session so the player can label an SDR rendition. */
export const SessionHdrStatusSchema = t.Object({ hdrStatus: HdrStatusSchema }, { $id: "SessionHdrStatus" });

export type SessionHdrStatus = typeof SessionHdrStatusSchema.static;

/** The replacement session plus the URL and position the player needs to reload HLS. */
export const SwitchPlaybackSessionResponseSchema = t.Composite(
	[
		PlaybackSessionSchema,
		t.Object({
			queue: t.Object({
				position: t.Integer({ minimum: 1 }),
				total: t.Integer({ minimum: 1 }),
			}),
		}),
		SessionSegmentModesSchema,
		SessionHdrStatusSchema,
		t.Object({
			playlistUrl: t.String(),
			positionSeconds: t.Number({ minimum: 0 }),
			replacedSessionId: t.String(),
		}),
	],
	{ $id: "SwitchPlaybackSessionResponse" },
);

export type SwitchPlaybackSessionResponse = typeof SwitchPlaybackSessionResponseSchema.static;

/**
 * `POST /playback-sessions` 201 response: the created session with its queue,
 * segment modes and HDR status, the saved subtitle delay, and the file's
 * chapters when it has any. The queue is spelled out like the switch response
 * above instead of reusing `SessionQueueResponseSchema`, whose module imports
 * this one.
 */
export const CreatePlaybackSessionResponseSchema = t.Composite(
	[
		PlaybackSessionSchema,
		t.Object({
			queue: t.Object({
				position: t.Integer({ minimum: 1 }),
				total: t.Integer({ minimum: 1 }),
			}),
		}),
		SessionSegmentModesSchema,
		MediaChaptersResponseSchema,
		SubtitleDelayFieldSchema,
		SessionHdrStatusSchema,
	],
	{ $id: "CreatePlaybackSessionResponse" },
);

export type CreatePlaybackSessionResponse = typeof CreatePlaybackSessionResponseSchema.static;

/** The `include` values `GET /playback-sessions/:id` accepts; every fragment is off by default. */
export const PLAYBACK_SESSION_INCLUDES = ["transcode", "diagnostics"] as const;

export type PlaybackSessionInclude = (typeof PLAYBACK_SESSION_INCLUDES)[number];

/** Query of `GET /playback-sessions/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type PlaybackSessionByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: PlaybackSessionInclude[] | undefined };

/**
 * `GET /playback-sessions/:id` response: the frozen core session always, and
 * each `include` fragment — the transcode progress (`transcode`) or the buffer
 * and segment diagnostics (`diagnostics`) — only when its value was requested.
 */
export const PlaybackSessionByIdResponseSchema = t.Composite(
	[
		PlaybackSessionSchema,
		t.Object({
			transcode: t.Optional(TranscodeProgressResponseSchema),
			diagnostics: t.Optional(PlaybackDiagnosticsSchema),
		}),
	],
	{ $id: "PlaybackSessionByIdResponse" },
);

/**
 * The by-id response under a field projection: `fields` projects only the core
 * session while each `include` fragment rides in full (at the default
 * `F = string` this is the schema's static type).
 */
export type PlaybackSessionByIdResponse<F extends string = string> = SelectFields<PlaybackSession, F> & {
	transcode?: TranscodeProgressResponse | undefined;
	diagnostics?: PlaybackDiagnostics | undefined;
};

/** Active playback session of the calling profile — the remote-control page's row. `durationSeconds` is the media file's duration, or `null` when it is unknown. */
export const PlaybackSessionSummarySchema = t.Object(
	{
		sessionId: t.String(),
		mediaFileId: t.String(),
		title: t.Nullable(t.String()),
		type: t.Nullable(t.String()),
		posterImageId: t.Nullable(t.String()),
		/** Version of the poster image — feeds the client's image cache key. */
		posterImageUpdatedAt: t.Nullable(WireTimestamp),
		mode: PlaybackModeSchema,
		state: t.String(),
		startedAtMs: t.Number({ minimum: 0 }),
		lastActivityMs: t.Number({ minimum: 0 }),
		positionSeconds: t.Nullable(t.Number({ minimum: 0 })),
		durationSeconds: t.Nullable(t.Integer({ minimum: 0 })),
		paused: t.Nullable(t.Boolean()),
	},
	{ $id: "PlaybackSessionSummary" },
);

export type PlaybackSessionSummary = typeof PlaybackSessionSummarySchema.static;

/** The `include` values `GET /me/playback-sessions` accepts; every fragment is off by default. */
export const MY_PLAYBACK_SESSIONS_INCLUDES = ["display"] as const;

export type MyPlaybackSessionsInclude = (typeof MY_PLAYBACK_SESSIONS_INCLUDES)[number];

/** `GET /me/playback-sessions` row: the summary, plus the title's display fields only when `include=display` asks. */
export const MyPlaybackSessionsListItemSchema = t.Composite(
	[
		PlaybackSessionSummarySchema,
		t.Object({
			metadataId: t.Optional(t.Nullable(t.String())),
			releaseDate: t.Optional(t.Nullable(t.String())),
			bitRate: t.Optional(t.Nullable(t.Integer())),
			episodeTitle: t.Optional(t.Nullable(t.String())),
			episodeNumber: t.Optional(t.Nullable(t.Integer())),
			seasonNumber: t.Optional(t.Nullable(t.Integer())),
		}),
	],
	{ $id: "MyPlaybackSessionsListItem" },
);

export const MyPlaybackSessionsResponseSchema = t.Object(
	{
		data: t.Array(MyPlaybackSessionsListItemSchema),
	},
	{ $id: "MyPlaybackSessionsResponse" },
);

export type MyPlaybackSessionsResponse = typeof MyPlaybackSessionsResponseSchema.static;

/** Reply of `POST /playback-sessions/:sessionId/cast-links`: a stream link a cast receiver opens without cookies, valid until `expiresAt`. */
export const CastUrlResponseSchema = t.Object(
	{
		url: t.String({ minLength: 1 }),
		expiresAt: WireTimestamp,
	},
	{ $id: "CastUrlResponse" },
);

export type CastUrlResponse = typeof CastUrlResponseSchema.static;

const IdempotencyKeyHeaderValueSchema = t.String({ minLength: 1, maxLength: 255 });

/** Headers of a route whose `Idempotency-Key` is mandatory. */
export const IdempotencyKeyHeadersSchema = t.Object(
	{
		"idempotency-key": IdempotencyKeyHeaderValueSchema,
	},
	{ $id: "IdempotencyKeyHeaders" },
);

/** Headers of a route whose `Idempotency-Key` is optional, bounded by the same 1-255 rule as the mandatory one. */
export const OptionalIdempotencyKeyHeadersSchema = t.Object(
	{
		"idempotency-key": t.Optional(IdempotencyKeyHeaderValueSchema),
	},
	{ $id: "OptionalIdempotencyKeyHeaders" },
);
