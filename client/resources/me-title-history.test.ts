import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { type TitleHistoryResponse, TitleHistoryResponseSchema } from "../../common";
import type { Fetcher } from "../core/types";
import { ReelVaultClient, ReelVaultError } from "../index";

/** Title-page viewing history is a paged read plus a manual create/delete pair. */

const ORIGIN = "http://reelvault.test";
const HISTORY_URL = `${ORIGIN}/v1/me/title-history/title-1`;

const historyResponse: TitleHistoryResponse = {
	data: [
		{
			id: "viewing-1",
			source: "event",
			watchedAt: "2026-01-04T18:30:00.000Z",
			position: 120,
			duration: 240,
			completed: true,
			season: 2,
			episode: 5,
		},
		{
			id: "viewing-2",
			source: "history",
			watchedAt: "2026-01-02T20:00:00.000Z",
			position: null,
			duration: null,
			completed: false,
			season: null,
			episode: null,
		},
	],
	page: 1,
	limit: 20,
	total: 2,
	totalPages: 1,
	hasMore: false,
	playCount: 2,
	firstPlayedAt: "2026-01-02T20:00:00.000Z",
	lastPlayedAt: "2026-01-04T18:30:00.000Z",
};

interface SentRequest {
	method: string;
	url: string;
	body?: string | undefined;
	contentType?: string | null | undefined;
}

function recordingClient(response: unknown = historyResponse) {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({
			method: options.method ?? "GET",
			url,
			body: typeof options.body === "string" ? options.body : undefined,
			contentType: new Headers(options.headers).get("content-type"),
		});

		return Promise.resolve(Response.json(response));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("title history read", () => {
	test("serializes page, limit, date bounds and the episode flag", async () => {
		const { client, sent } = recordingClient();

		await client.me.listTitleHistory("title-1", {
			page: 2,
			limit: 10,
			from: "2026-01-01T00:00:00.000Z",
			to: "2026-01-31T23:59:59.999Z",
			includeEpisodes: true,
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/me/title-history/title-1");
		expect(url.searchParams.get("page")).toBe("2");
		expect(url.searchParams.get("limit")).toBe("10");
		expect(url.searchParams.get("from")).toBe("2026-01-01T00:00:00.000Z");
		expect(url.searchParams.get("to")).toBe("2026-01-31T23:59:59.999Z");
		expect(url.searchParams.get("includeEpisodes")).toBe("true");
	});

	test("omits parameters the caller did not supply", async () => {
		const { client, sent } = recordingClient();

		await client.me.listTitleHistory("title-1");

		expect(sent).toEqual([{ method: "GET", url: HISTORY_URL, body: undefined, contentType: null }]);
	});

	test("refuses a viewing without the completed flag and episode numbers the server always sends", () => {
		const {
			completed: _completed,
			season: _season,
			episode: _episode,
			...entry
		} = historyResponse.data[0] ?? {
			id: "viewing-1",
			source: "history" as const,
			watchedAt: "2026-01-04T18:30:00.000Z",
			position: null,
			duration: null,
			completed: true,
			season: null,
			episode: null,
		};

		expect(Value.Check(TitleHistoryResponseSchema, { ...historyResponse, data: [entry] })).toBe(false);
	});

	test("returns the server page and counters unchanged", async () => {
		const { client } = recordingClient();

		const result = await client.me.listTitleHistory("title-1");

		expect(result).toEqual(historyResponse);
		expect(Value.Check(TitleHistoryResponseSchema, result)).toBe(true);
	});
});

describe("title history writes", () => {
	test("posts the manual viewing body as JSON", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.addTitleViewing("title-1", {
			mediaFileId: "file-9",
			watchedAt: "2026-02-01",
		});

		expect(sent).toEqual([
			{
				method: "POST",
				url: HISTORY_URL,
				body: '{"mediaFileId":"file-9","watchedAt":"2026-02-01"}',
				contentType: "application/json",
			},
		]);
	});

	test("deletes the viewing at its own path", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.deleteWatchedHistoryEntry("viewing-1");

		expect(sent).toEqual([{ method: "DELETE", url: `${ORIGIN}/v1/me/watched-history/viewing-1`, body: undefined, contentType: null }]);
	});

	test("encodes metadata and viewing ids that contain path or query characters", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.listTitleHistory("meta/1 ?#2");
		await client.me.addTitleViewing("meta/1 ?#2", { episodeId: "e/1 ?#2" });
		await client.me.deleteWatchedHistoryEntry("view/1 ?#2");

		const encodedMetadata = `${ORIGIN}/v1/me/title-history/meta%2F1%20%3F%232`;
		expect(sent.map((request) => request.url)).toEqual([
			encodedMetadata,
			encodedMetadata,
			`${ORIGIN}/v1/me/watched-history/view%2F1%20%3F%232`,
		]);
	});

	test("rejects with the server's stable error code on a failed create", async () => {
		const codes = [
			"history.entry.invalid_date",
			"history.entry.future_date",
			"history.entry.media_mismatch",
			"history.entry.episode_mismatch",
		];
		for (const code of codes) {
			const fetcher: Fetcher = () => Promise.resolve(Response.json({ statusCode: 400, code, message: "Rejected" }, { status: 400 }));
			const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });
			const pending = client.me.addTitleViewing("title-1", { watchedAt: "not-a-date" });

			await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
			await expect(pending).rejects.toMatchObject({ status: 400, code, method: "POST", url: HISTORY_URL });
		}
	});
});
