import type {
	CastUrlResponse,
	CreatePlaybackSession,
	MyPlaybackSessionsResponse,
	PlaybackDiagnostics,
	PlaybackViewResponse,
	SessionQueueResponse,
	StreamHeartbeatResponse,
	StreamSeekResponse,
	TranscodeProgressResponse,
} from "@sdk/common";
import type { ClosedCountResponse } from "@sdk/common/operation-results";
import type { PlaybackCommand, PlaybackCommandResponse } from "@sdk/common/realtime";
import { BaseResource } from "../core/base-resource";

export interface LiveSwitchBody {
	qualityProfile?: "lan" | "wan" | undefined;
	maxBitrateKbps?: number | undefined;
	audioStreamIndex?: number | undefined;
	subtitleId?: string | null | undefined;
}

/** The replacement session and the decision that produced it (live switch, no restart). */
export interface LiveSwitchResult {
	operationId: string;
	mode: "direct-stream" | "transcode";
	sessionId: string;
	replacedSessionId: string;
	reasons: Record<string, unknown>;
	playlistUrl: string;
	positionSeconds: number;
	audioStreamIndex: number | null;
	subtitleLanguage: string | null;
	subtitlesEnabled: boolean;
	forcedSubtitlesOnly: boolean;
	subtitleId: string | null;
	subtitleStreamIndex: number | null;
	subtitleType: string | null;
	queue: unknown[];
	segmentModes: Record<string, unknown>;
	hdrStatus: Record<string, unknown>;
}

export class PlaybackSessionsClient extends BaseResource {
	getView(mediaFileId: string): Promise<PlaybackViewResponse> {
		if (!mediaFileId) return Promise.reject(new Error("mediaFileId is required"));

		return this._get<PlaybackViewResponse>(`/playback-sessions/view/${mediaFileId}`);
	}

	listMine(): Promise<MyPlaybackSessionsResponse> {
		return this._get<MyPlaybackSessionsResponse>("/me/playback-sessions");
	}

	create(body: CreatePlaybackSession, options?: { idempotencyKey?: string }): Promise<SessionQueueResponse> {
		// Validation and normalization (codec cleanup, ranges, defaults) live on
		// the server contract — raw client state goes out as-is.
		return this._post("/playback-sessions", {
			body,
			headers: { "Idempotency-Key": options?.idempotencyKey ?? crypto.randomUUID() },
		});
	}

	getPlaylist(sessionId: string): Promise<Blob> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		return this._get<Blob>(`/playback-sessions/${sessionId}/playlist`);
	}

	getPlaylistUrl(sessionId: string): string {
		return this.apiUrl(`/playback-sessions/${sessionId}/playlist`).toString();
	}

	getSegment(sessionId: string, segment: string): Promise<Blob> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		if (!segment) return Promise.reject(new Error("segment is required"));

		return this._get<Blob>(`/playback-sessions/${sessionId}/segments/${segment}`);
	}

	getSegmentUrl(sessionId: string, segment: string): string {
		return this.apiUrl(`/playback-sessions/${sessionId}/segments/${segment}`).toString();
	}

	/** A stream link a cast receiver can open without cookies. The server refuses it while `cast` is off. */
	createCastUrl(sessionId: string): Promise<CastUrlResponse> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		return this._post<CastUrlResponse>(`/playback-sessions/${sessionId}/cast-links`);
	}

	/** Sends a control command to the players subscribed to a playback session. */
	sendCommand(sessionId: string, command: PlaybackCommand): Promise<PlaybackCommandResponse> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		return this._post<PlaybackCommandResponse>(`/events/playback-sessions/${sessionId}/command`, {
			body: command,
		});
	}

	seek(sessionId: string, position: number): Promise<StreamSeekResponse> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		// The server clamps the position to [0, duration].
		return this._post<StreamSeekResponse>(`/playback-sessions/${sessionId}/seek`, {
			body: { position },
		});
	}

	getTranscodeProgress(sessionId: string): Promise<TranscodeProgressResponse> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		return this._get<TranscodeProgressResponse>(`/playback-sessions/${sessionId}/transcode-progress`);
	}

	getDiagnostics(sessionId: string): Promise<PlaybackDiagnostics> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		return this._get<PlaybackDiagnostics>(`/playback-sessions/${sessionId}/diagnostics`);
	}

	keepAlive(
		sessionId: string,
		progress?: {
			position?: number | null;
			audioStreamIndex?: number | null;
			subtitleId?: string | null;
			duration?: number | null;
			isPaused?: boolean | null;
		},
	): Promise<StreamHeartbeatResponse> {
		if (!sessionId || typeof sessionId !== "string" || sessionId.trim().length === 0) {
			return Promise.resolve({ status: "ok", sessionId: "", timestamp: new Date().toISOString(), state: "active", generation: 0 });
		}

		// Optional piggy-backed playback progress — one request instead of
		// heartbeat + progress-save on every interval.
		return this._post<StreamHeartbeatResponse>(`/playback-sessions/${sessionId}/heartbeat`, { body: progress ?? undefined });
	}

	release(sessionId: string): Promise<void> {
		if (!sessionId || typeof sessionId !== "string" || sessionId.trim().length === 0) {
			return Promise.resolve();
		}

		return this._delete<void>(`/playback-sessions/${sessionId}`);
	}

	/** Ends every playback session of the calling profile (the close-all action on the remote-control page). */
	releaseMine(): Promise<ClosedCountResponse> {
		return this._post("/me/playback-sessions/bulk-delete", { body: { all: true } });
	}

	/** Replaces an active session in place with a new playlist using the requested tracks. */
	switchSession(sessionId: string, body: LiveSwitchBody): Promise<LiveSwitchResult> {
		if (!sessionId) return Promise.reject(new Error("sessionId is required"));

		return this._post(`/playback-sessions/${encodeURIComponent(sessionId)}/switch`, { body });
	}
}
