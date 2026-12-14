import { describe, expect, expectTypeOf, test } from "bun:test";
import type { PlaybackDiagnostics, TranscodeProgressResponse } from "../../common/stream";
import { BASE_URL, ORIGIN, recordingClient } from "../../tests/helpers/recording-client";
import { ReelVaultValidationError } from "../core/errors";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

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

const createResponse = {
	operationId: "op-1",
	mode: "transcode",
	sessionId: "sess-1",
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
	subtitleDelayMs: 250,
	chapters: [{ id: "chapter-1", title: "Opening", startSeconds: 0, endSeconds: 120, index: 0 }],
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A fetcher that also records the outgoing headers, for the idempotency-key pins. */
function headerClient(response: unknown): { client: ReelVaultClient; seen: Array<{ url: string; headers: Headers }> } {
	const seen: Array<{ url: string; headers: Headers }> = [];
	const fetcher: Fetcher = (url, options) => {
		seen.push({ url, headers: new Headers(options.headers) });

		return Promise.resolve(Response.json(response));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), seen };
}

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

	test("create sends the forceSdr hint with the session body and returns the wire fields of the 201 response", async () => {
		const { client, sent } = recordingClient(createResponse);

		const result = await client.playbackSessions.create({ mediaFileId: "file-1", forceSdr: true }, { idempotencyKey: "key-1" });

		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/playback-sessions`);
		expect(sent[0]?.body).toEqual({ mediaFileId: "file-1", forceSdr: true });
		expect(result.sessionId).toBe("sess-1");
		expect(result.queue).toEqual({ position: 2, total: 12 });
		expect(result.hdrStatus).toBe("toneMapped");
		expect(result.segmentModes.intro).toBe("auto");
		expect(result.subtitleDelayMs).toBe(250);
		expectTypeOf(result.subtitleDelayMs).toEqualTypeOf<number>();
		expect(result.chapters).toEqual([{ id: "chapter-1", title: "Opening", startSeconds: 0, endSeconds: 120, index: 0 }]);
	});

	test("create sends the given idempotency key verbatim and generates a fresh one when none is given", async () => {
		const explicit = headerClient(createResponse);
		const generated = headerClient(createResponse);

		await explicit.client.playbackSessions.create({ mediaFileId: "file-1" }, { idempotencyKey: "key-1" });
		await generated.client.playbackSessions.create({ mediaFileId: "file-1" });
		await generated.client.playbackSessions.create({ mediaFileId: "file-1" });

		expect(explicit.seen[0]?.headers.get("idempotency-key")).toBe("key-1");
		const firstKey = generated.seen[0]?.headers.get("idempotency-key");
		const secondKey = generated.seen[1]?.headers.get("idempotency-key");
		expect(firstKey).toMatch(UUID_PATTERN);
		expect(secondKey).toMatch(UUID_PATTERN);
		expect(secondKey).not.toBe(firstKey);
	});

	test("a per-request Idempotency-Key header wins over the create key", async () => {
		const { client, seen } = headerClient(createResponse);

		await client.playbackSessions.create(
			{ mediaFileId: "file-1" },
			{ idempotencyKey: "key-1" },
			{ headers: { "Idempotency-Key": "override" } },
		);

		expect(seen[0]?.headers.get("idempotency-key")).toBe("override");
	});

	test("keepAlive accepts explicit undefined progress fields", async () => {
		const { client, sent } = recordingClient({
			status: "ok",
			sessionId: "sess-1",
			timestamp: "2026-12-13T00:00:00.000Z",
			state: "active",
			generation: 1,
		});

		await client.playbackSessions.keepAlive("sess-1", { position: undefined, subtitleId: undefined });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/playback-sessions/sess-1/heartbeat`, body: {} }]);
	});
});

describe("playback session reads and URL builders", () => {
	test("getView joins the include sections into one query value for the encoded media file id, and omits it when absent", async () => {
		const { client, sent } = recordingClient();

		await client.playbackSessions.getView("file/1", { include: ["markers", "chapters"] });
		await client.playbackSessions.getView("file-2");

		const withInclude = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(withInclude.pathname).toBe("/v1/playback-sessions/view/file%2F1");
		expect(withInclude.searchParams.get("include")).toBe("markers,chapters");
		expect(sent[1]).toEqual({ method: "GET", url: `${BASE_URL}/playback-sessions/view/file-2`, body: undefined });
	});

	test("listMine asks for the display fields only when include names them", async () => {
		const { client, sent } = recordingClient({ data: [] });

		await client.playbackSessions.listMine({ include: ["display"] });
		await client.playbackSessions.listMine();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/me/playback-sessions?include=display`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/me/playback-sessions`, body: undefined },
		]);
	});

	test("getById sends fields and include for the encoded session id and keeps the fragments in the type", async () => {
		const { client, sent } = recordingClient({ sessionId: "sess/1" });

		const result = await client.playbackSessions.getById("sess/1", { fields: "sessionId", include: ["transcode", "diagnostics"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/playback-sessions/sess%2F1");
		expect(url.searchParams.get("fields")).toBe("sessionId");
		expect(url.searchParams.getAll("include")).toEqual(["transcode", "diagnostics"]);
		expectTypeOf(result.sessionId).toEqualTypeOf<string>();
		expectTypeOf(result.transcode).toEqualTypeOf<TranscodeProgressResponse | undefined>();
		expectTypeOf(result.diagnostics).toEqualTypeOf<PlaybackDiagnostics | undefined>();
	});

	test("seek posts the position to the encoded session route", async () => {
		const { client, sent } = recordingClient({ positionSeconds: 120 });

		await client.playbackSessions.seek("sess/1", 120);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/playback-sessions/sess%2F1/seek`, body: { position: 120 } }]);
	});

	test("getTranscodeProgress and getDiagnostics read the encoded session routes", async () => {
		const { client, sent } = recordingClient({});

		await client.playbackSessions.getTranscodeProgress("sess/1");
		await client.playbackSessions.getDiagnostics("sess/1");

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/playback-sessions/sess%2F1/transcode-progress`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/playback-sessions/sess%2F1/diagnostics`, body: undefined },
		]);
	});

	test("the playlist, segment and cast URL builders encode every segment and keep dots", () => {
		const { client } = recordingClient();

		expect(client.playbackSessions.getPlaylistUrl("sess/1")).toBe(`${BASE_URL}/playback-sessions/sess%2F1/playlist`);
		expect(client.playbackSessions.getSegmentUrl("sess/1", "seg-1.ts")).toBe(`${BASE_URL}/playback-sessions/sess%2F1/segments/seg-1.ts`);
		expect(client.playbackSessions.getCastPlaylistUrl("sess/1", "link/1")).toBe(
			`${BASE_URL}/playback-sessions/sess%2F1/cast/link%2F1/playlist`,
		);
		expect(client.playbackSessions.getCastSegmentUrl("sess/1", "link/1", "seg/2.ts")).toBe(
			`${BASE_URL}/playback-sessions/sess%2F1/cast/link%2F1/segments/seg%2F2.ts`,
		);
	});
});
