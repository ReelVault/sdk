import type { PlaybackDecision, PlaybackMode, SessionLifecycleState } from "./stream.types";

export interface StreamingSession {
	readonly id: string;
	/** Media file selected when this session was created. */
	readonly mediaFileId: string;
	/** Active profile that owns this in-memory session. */
	readonly profileId: string;
	readonly tempDir: string;
	/** Negotiated at session creation; may be updated by the software-fallback restart. */
	decision: PlaybackDecision;
	readonly inputPath: string;
	readonly mode: PlaybackMode;
	operationId?: string | undefined;
	readonly createdAt: number;
	/** Bumped on every FFmpeg process (re)start inside this session. */
	generation: number;
	/** Current FFmpeg process; null before the first start and between restarts. Stays attached after a normal EOF exit. */
	process: Bun.Subprocess | null;
	startTime: number;
	/** Last client contact (heartbeat/playlist/segment/seek) — independent of process liveness. */
	lastActivity: number;
	/** Playback position in seconds from the latest heartbeat that reported one. */
	lastPositionSeconds?: number | null | undefined;
	/** Pause state from the latest heartbeat that reported one. */
	lastPaused?: boolean | null | undefined;
	state: SessionLifecycleState;
	/** Source duration in ms (from ingest), denominator of the encode percent. */
	durationMs: number | null;
	/** Latest ffmpeg stats-line position, updated by the transcode progress monitor. */
	transcodePositionMs: number | null;
	/** Encode position relative to `durationMs`; null when the duration is unknown. */
	transcodePercent: number | null;
	/** ffmpeg-reported encode speed (e.g. "4.2x"). */
	transcodeSpeed: string | null;
}
