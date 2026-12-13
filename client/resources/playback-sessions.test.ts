import { describe, expect, test } from "bun:test";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";
import { ReelVaultValidationError } from "../core/errors";

const switchResponse = {
	operationId: "op-1",
	mode: "transcode",
	sessionId: "sess-2",
	reasons: { video: { code: "stream.transcode" }, audio: { code: "stream.direct" } },
	audioStreamIndex: 1,
	subtitleLanguage: "eng",
	subtitlesEnabled: true,
	forcedSubtitlesOnly: false,
	subtitleId: "sub-1",
	subtitleStreamIndex: 3,
	subtitleType: "embedded",
	queue: { position: 2, total: 12 },
	segmentModes: { intro: "auto", credits: "never", recap: "ask", preview: "auto", chapter: "auto", highlight: "never" },
	hdrStatus: "toneMapped",
	playlistUrl: "/v1/playback-sessions/sess-2/playlist",
	positionSeconds: 120,
	replacedSessionId: "sess-1",
};

describe("playback session switch client", () => {
	test("switchSession sends the in-session body and returns the replacement session with its HDR status", async () => {
		const { client, sent } = recordingClient(switchResponse);
		const body = { qualityProfile: "wan" as const, maxBitrateKbps: 4000, audioStreamIndex: 1, subtitleId: null };

		const result = await client.playbackSessions.switchSession("sess-1", body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/playback-sessions/sess-1/switch`, body }]);
		expect(result.sessionId).toBe("sess-2");
		expect(result.replacedSessionId).toBe("sess-1");
		expect(result.hdrStatus).toBe("toneMapped");
		expect(result.playlistUrl).toBe("/v1/playback-sessions/sess-2/playlist");
		expect(result.positionSeconds).toBe(120);
		expect(result.queue).toEqual({ position: 2, total: 12 });
		expect(result.segmentModes.intro).toBe("auto");
	});

	test("keepAlive without progress sends an empty JSON body the server accepts", async () => {
		const { client, sent } = recordingClient({
			status: "ok",
			sessionId: "sess-1",
			timestamp: "2026-12-13T00:00:00.000Z",
			state: "active",
			generation: 1,
		});

		await client.playbackSessions.keepAlive("sess-1");
		await client.playbackSessions.keepAlive("sess-1", { position: 42, isPaused: true });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/playback-sessions/sess-1/heartbeat`, body: {} },
			{ method: "POST", url: `${BASE_URL}/playback-sessions/sess-1/heartbeat`, body: { position: 42, isPaused: true } },
		]);
	});

	test("keepAlive and release refuse an empty session id before any request is sent", async () => {
		const { client, sent } = recordingClient(switchResponse);

		await expect(client.playbackSessions.keepAlive("")).rejects.toThrow(ReelVaultValidationError);
		await expect(client.playbackSessions.release("")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("create sends the forceSdr hint with the session body", async () => {
		const { client, sent } = recordingClient(switchResponse);

		await client.playbackSessions.create({ mediaFileId: "file-1", forceSdr: true }, { idempotencyKey: "key-1" });

		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/playback-sessions`);
		expect(sent[0]?.body).toEqual({ mediaFileId: "file-1", forceSdr: true });
	});
});
