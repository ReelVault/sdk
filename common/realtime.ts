import type { MaintenanceStatus } from "./admin-maintenance";
import type { DownloadStatus } from "./downloads";
import type { ErrorCode } from "./errors";
import { t } from "./schema-t";
import type { TranscodeProgressResponse } from "./stream";
import type { WorkerOperationStatus } from "./workers";

export const PlaybackCommandTypeSchema = t.Union(
	[t.Literal("play"), t.Literal("pause"), t.Literal("seek"), t.Literal("stop"), t.Literal("setVolume")],
	{ $id: "PlaybackCommandType" },
);

export type PlaybackCommandType = typeof PlaybackCommandTypeSchema.static;

export const PlaybackCommandSchema = t.Object(
	{
		type: PlaybackCommandTypeSchema,
		position: t.Optional(t.Number({ minimum: 0 })),
		/** Relative seek offset in seconds (e.g. -10 or +10). */
		relative: t.Optional(t.Number()),
		/** Only for `setVolume` — target loudness in the 0..1 range. */
		volume: t.Optional(t.Number({ minimum: 0, maximum: 1 })),
	},
	{ $id: "PlaybackCommand" },
);

export type PlaybackCommand = typeof PlaybackCommandSchema.static;

export const PlaybackCommandResponseSchema = t.Object(
	{
		delivered: t.Boolean(),
		command: PlaybackCommandTypeSchema,
		position: t.Optional(t.Number()),
		relative: t.Optional(t.Number()),
		volume: t.Optional(t.Number({ minimum: 0, maximum: 1 })),
	},
	{ $id: "PlaybackCommandResponse" },
);

export type PlaybackCommandResponse = typeof PlaybackCommandResponseSchema.static;

/** Wire-schema version of every server-sent realtime frame. Bumped on a breaking envelope change. */
export const REALTIME_SCHEMA_VERSION = 1 as const;

/**
 * Every server-sent realtime event uses this envelope. `seq` is assigned by the
 * server and is strictly increasing for the process lifetime, so a client can
 * reconnect with the last sequence it saw and ask for the events it missed.
 * Sockets opened through the SDK always negotiate `?compact=1` and receive only
 * `data` / `timestamp`; this contract has no legacy aliases.
 */
export interface RealtimeEnvelope<TData = unknown> {
	readonly version: typeof REALTIME_SCHEMA_VERSION;
	readonly type: string;
	readonly seq: number;
	readonly timestamp: string;
	readonly data: TData;
	readonly profileId?: string | null | undefined;
}

/** Markers sent after a resync replay; they are control frames, not events. */
export interface RealtimeResyncFrame {
	readonly type: "resync.complete" | "resync.reset";
	readonly version: typeof REALTIME_SCHEMA_VERSION;
	readonly seq: number;
	readonly reason?: "gap" | "scope_rejected" | undefined;
}

export interface PlaybackSessionProgressEvent {
	sessionId: string;
	position?: number | undefined;
	duration?: number | undefined;
	isPaused?: boolean | undefined;
}

export interface RealtimeEventMap {
	"notification:created": {
		id?: string | undefined;
		userId?: string | undefined;
		profileId?: string | null | undefined;
		title?: string | undefined;
		message?: string | null | undefined;
		type?: string | undefined;
		read?: boolean | undefined;
		createdAt?: string | undefined;
		data?: unknown;
		[key: string]: unknown;
	};
	"worker:job:completed": {
		jobId: string;
		workerId: string;
		type: string;
		[key: string]: unknown;
	};
	"worker:job:failed": {
		jobId: string;
		workerId: string;
		type: string;
		errorCode: ErrorCode;
		[key: string]: unknown;
	};
	"worker:operation:created": {
		operationId: string;
		type: string;
		status: WorkerOperationStatus;
		[key: string]: unknown;
	};
	/** Throttled to at most one message per second per running job (matches the DB progress-write throttle). */
	"worker:progress": {
		jobId: string;
		operationId?: string | undefined;
		workerId: string;
		percent: number;
		[key: string]: unknown;
	};
	/** Whole-percent progress of a download, sent to the owning profile only. */
	"download:progress": {
		jobId: string;
		percent: number;
		state: DownloadStatus;
		[key: string]: unknown;
	};
	/** Terminal download state change, sent to the owning profile only. */
	"download:updated": {
		jobId: string;
		state: DownloadStatus;
		[key: string]: unknown;
	};
	/** Admin-only stage updates; the payload is the shared `MaintenanceStatus`, so the terminal `completed`/`failed` flags and the install `target` ride every frame. */
	"maintenance:progress": MaintenanceStatus;
	"plugin:enabled": {
		pluginId?: string | undefined;
		[key: string]: unknown;
	};
	"plugin:disabled": {
		pluginId?: string | undefined;
		[key: string]: unknown;
	};
	/** Sent to administrators when settings are saved or reset; `keys` lists the settings that changed. */
	"settings:changed": {
		keys: string[];
		actorUserId?: string | undefined;
		updatedAt: string;
	};
	"library:scan:started": {
		libraryId?: string | undefined;
		libraryTitle?: string | undefined;
		[key: string]: unknown;
	};
	/** Whole-percent enqueue progress of a library scan, broadcast like the completion event. */
	"library:scan:progress": {
		libraryId?: string | undefined;
		libraryTitle?: string | undefined;
		percent: number;
		[key: string]: unknown;
	};
	"library:scan:completed": {
		libraryId?: string | undefined;
		libraryTitle?: string | undefined;
		[key: string]: unknown;
	};
	"playback:session:started": {
		sessionId: string;
		mediaFileId: string;
	};
	"playback:session:ended": {
		sessionId: string;
		mediaFileId: string;
		reason?: string | undefined;
	};
	"playback:session:seeked": {
		sessionId: string;
		startTime: number;
		position?: number | undefined;
	};
	"playback:session:progress": PlaybackSessionProgressEvent;
	/** Transcode progress, sent to the playback session only; same payload as the REST transcode-progress read. */
	"playback:transcode:progress": TranscodeProgressResponse;
	"playback:session:terminated": {
		sessionId: string;
		mediaFileId?: string | undefined;
		reason?: string | undefined;
	};
	"playback:command": {
		sessionId: string;
		command: PlaybackCommand;
		senderProfileId?: string | undefined;
	};
	"playback:progress:updated": {
		mediaFileId: string;
		position: number;
		duration: number;
		completed: boolean;
		audioStreamIndex?: number | null | undefined;
		subtitleId?: string | null | undefined;
	};
	"auth:session:revoked": {
		sessionId: string;
		userId?: string | undefined;
	};
	/** Admin-only marker inventory change: an imported file (`import`), a manual replacement (`set`), a delete (`delete`), a plugin write (`plugin`) or an ingest/refresh worker's chapter-derived markers (`automatic`); `mediaFileId` scopes a single-file change. */
	"media-markers:changed": {
		mediaFileId?: string | undefined;
		action: "import" | "set" | "delete" | "plugin" | "automatic";
	};
	"system.resource_alert": unknown;
	"system.rescue_state": unknown;
}

/** Plugin events are the only dynamic names; their shape stays a template literal so arbitrary strings cannot slip in. */
export type RealtimeEventName = keyof RealtimeEventMap | `plugin:${string}:${string}`;

export type RealtimePayload<E extends string> = E extends keyof RealtimeEventMap ? RealtimeEventMap[E] : unknown;
