import type { PlaybackViewQuery, PlaybackViewResponse } from "@sdk/common/composite-views";
import type { SelectFields } from "@sdk/common/contract/fields";
import type { SessionQueueResponse } from "@sdk/common/episode-navigation";
import type { ClosedCountResponse } from "@sdk/common/operation-results";
import type {
	CastUrlResponse,
	CreatePlaybackSession,
	MyPlaybackSessionsInclude,
	MyPlaybackSessionsResponse,
	PlaybackSessionByIdQuery,
	PlaybackSessionByIdResponse,
	SwitchPlaybackSessionBody,
	SwitchPlaybackSessionResponse,
} from "@sdk/common/playback-sessions";
import type { PlaybackCommand, PlaybackCommandResponse } from "@sdk/common/realtime";
import type { PlaybackDiagnostics, StreamHeartbeatResponse, StreamSeekResponse, TranscodeProgressResponse } from "@sdk/common/stream";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class PlaybackSessionsClient extends BaseResource {
	/** The file, its title and the effective preferences; `query.include` adds the named sections. */
	getView(mediaFileId: string, query?: PlaybackViewQuery, requestOptions?: RequestOptions): Promise<PlaybackViewResponse> {
		return this._get<PlaybackViewResponse>(`/playback-sessions/view/${this.segment(mediaFileId)}`, {
			query: query?.include?.length ? { include: query.include.join(",") } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listMine(query?: { include?: MyPlaybackSessionsInclude[] }, requestOptions?: RequestOptions): Promise<MyPlaybackSessionsResponse> {
		return this._get<MyPlaybackSessionsResponse>("/me/playback-sessions", {
			query: query?.include?.length ? { include: query.include.join(",") } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	create(
		body: CreatePlaybackSession,
		options?: { idempotencyKey?: string },
		requestOptions?: RequestOptions,
	): Promise<SessionQueueResponse> {
		// Validation and normalization (codec cleanup, ranges, defaults) live on
		// the server contract — raw client state goes out as-is.
		return this._post("/playback-sessions", {
			body,
			headers: this.mergeCallHeaders({ "Idempotency-Key": options?.idempotencyKey ?? crypto.randomUUID() }, requestOptions?.headers),
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
		});
	}

	/** The session row; `query.include` adds its transcode progress or diagnostics. */
	getById<F extends string>(
		sessionId: string,
		query?: PlaybackSessionByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<PlaybackSessionByIdResponse, F>> {
		return this._get<SelectFields<PlaybackSessionByIdResponse, F>>(`/playback-sessions/${this.segment(sessionId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * The raw HLS playlist response, like `media.getArtifact`: headers are kept
	 * and the body is the caller's to read (`text()` for the manifest). The
	 * request timeout covers the headers only — no deadline bounds the body
	 * read afterwards.
	 */
	getPlaylist(sessionId: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/playback-sessions/${this.segment(sessionId)}/playlist`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Absolute playlist URL for a player the caller opens itself. It carries no credentials — opening it requires the session cookie (see `apiUrl`). */
	getPlaylistUrl(sessionId: string): string {
		return this.apiUrl(`/playback-sessions/${this.segment(sessionId)}/playlist`).toString();
	}

	/**
	 * One raw HLS segment response, like `media.getArtifact`: headers are kept
	 * and the body is the caller's to read (`arrayBuffer()` for the media
	 * bytes). The request timeout covers the headers only — no deadline bounds
	 * the body read afterwards.
	 */
	getSegment(sessionId: string, segment: string, requestOptions?: RequestOptions): Promise<Response> {
		return this._requestRaw(`/playback-sessions/${this.segment(sessionId)}/segments/${this.segment(segment)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Absolute segment URL for a player the caller opens itself. It carries no credentials — opening it requires the session cookie (see `apiUrl`). */
	getSegmentUrl(sessionId: string, segment: string): string {
		return this.apiUrl(`/playback-sessions/${this.segment(sessionId)}/segments/${this.segment(segment)}`).toString();
	}

	/** A stream link a cast receiver can open without cookies. The server refuses it while `cast` is off. */
	createCastUrl(sessionId: string, requestOptions?: RequestOptions): Promise<CastUrlResponse> {
		return this._post<CastUrlResponse>(`/playback-sessions/${this.segment(sessionId)}/cast-links`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The HLS manifest a cast receiver opens; the cast link is the credential, so no cookie is needed. */
	getCastPlaylistUrl(sessionId: string, link: string): string {
		return this.apiUrl(`/playback-sessions/${this.segment(sessionId)}/cast/${this.segment(link)}/playlist`).toString();
	}

	/** One HLS segment of a cast stream, authorised by the same cast link. */
	getCastSegmentUrl(sessionId: string, link: string, segment: string): string {
		return this.apiUrl(
			`/playback-sessions/${this.segment(sessionId)}/cast/${this.segment(link)}/segments/${this.segment(segment)}`,
		).toString();
	}

	/** Sends a control command to the players subscribed to a playback session. */
	sendCommand(sessionId: string, command: PlaybackCommand, requestOptions?: RequestOptions): Promise<PlaybackCommandResponse> {
		return this._post<PlaybackCommandResponse>(`/playback-sessions/${this.segment(sessionId)}/commands`, {
			body: command,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	seek(sessionId: string, position: number, requestOptions?: RequestOptions): Promise<StreamSeekResponse> {
		// The server clamps the position to [0, duration].
		return this._post<StreamSeekResponse>(`/playback-sessions/${this.segment(sessionId)}/seek`, {
			body: { position },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getTranscodeProgress(sessionId: string, requestOptions?: RequestOptions): Promise<TranscodeProgressResponse> {
		return this._get<TranscodeProgressResponse>(`/playback-sessions/${this.segment(sessionId)}/transcode-progress`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getDiagnostics(sessionId: string, requestOptions?: RequestOptions): Promise<PlaybackDiagnostics> {
		return this._get<PlaybackDiagnostics>(`/playback-sessions/${this.segment(sessionId)}/diagnostics`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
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
		requestOptions?: RequestOptions,
	): Promise<StreamHeartbeatResponse> {
		// Optional piggy-backed playback progress — one request instead of
		// heartbeat + progress-save on every interval.
		return this._post<StreamHeartbeatResponse>(`/playback-sessions/${this.segment(sessionId)}/heartbeat`, {
			body: progress ?? {},
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	release(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/playback-sessions/${this.segment(sessionId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Ends every playback session of the calling profile (the close-all action on the remote-control page). */
	releaseMine(requestOptions?: RequestOptions): Promise<ClosedCountResponse> {
		return this._post("/me/playback-sessions/bulk-delete", {
			body: { all: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Replaces an active session in place with a new playlist using the requested tracks. */
	switchSession(
		sessionId: string,
		body: SwitchPlaybackSessionBody,
		requestOptions?: RequestOptions,
	): Promise<SwitchPlaybackSessionResponse> {
		return this._post(`/playback-sessions/${this.segment(sessionId)}/switch`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
