import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	type ContinueWatchingItem,
	ContinueWatchingItemSchema,
	ContinueWatchingResponseSchema,
	type ContinueWatchingSortBy,
	UpdateContinueWatchingStateSchema,
} from "../../common";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

/** Continue-watching sorting, paused titles and the per-title state write are server-side contracts of /v1/me/continue-watching. */

const ORIGIN = "http://reelvault.test";
const BASE_URL = `${ORIGIN}/v1`;
const CW_URL = `${BASE_URL}/me/continue-watching`;

interface SentRequest {
	method: string;
	url: string;
	body: unknown;
}

function recordingClient(response?: unknown) {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({ method: options.method ?? "GET", url, body: typeof options.body === "string" ? JSON.parse(options.body) : undefined });

		return Promise.resolve(Response.json(response ?? { data: [] }));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("continue-watching query contract", () => {
	test("sends every supported sort key in sortBy", async () => {
		const cases: Array<{ sortBy: ContinueWatchingSortBy; expected: string }> = [
			{ sortBy: "lastWatched", expected: "lastWatched" },
			{ sortBy: "title", expected: "title" },
			{ sortBy: "addedAt", expected: "addedAt" },
			{ sortBy: "pinned", expected: "pinned" },
		];

		for (const { sortBy, expected } of cases) {
			const { client, sent } = recordingClient();

			await client.me.listContinueWatching({ sortBy });

			expect(sent[0]?.method).toBe("GET");
			expect(new URL(sent[0]?.url ?? "").searchParams.get("sortBy")).toBe(expected);
		}
	});

	test("sends the requested sort direction", async () => {
		const ascending = recordingClient();
		const descending = recordingClient();

		await ascending.client.me.listContinueWatching({ sortOrder: "asc" });
		await descending.client.me.listContinueWatching({ sortOrder: "desc" });

		expect(new URL(ascending.sent[0]?.url ?? "").searchParams.get("sortOrder")).toBe("asc");
		expect(new URL(descending.sent[0]?.url ?? "").searchParams.get("sortOrder")).toBe("desc");
	});

	test("sends the paused-title flag as a boolean query value", async () => {
		const included = recordingClient();
		const excluded = recordingClient();

		await included.client.me.listContinueWatching({ includeDismissed: true });
		await excluded.client.me.listContinueWatching({ includeDismissed: false });

		expect(new URL(included.sent[0]?.url ?? "").searchParams.get("includeDismissed")).toBe("true");
		expect(new URL(excluded.sent[0]?.url ?? "").searchParams.get("includeDismissed")).toBe("false");
	});

	test("serializes a combined sorting, limit and paused-title query", async () => {
		const { client, sent } = recordingClient();

		await client.me.listContinueWatching({
			sortBy: "addedAt",
			sortOrder: "desc",
			limit: 25,
			includeDismissed: true,
		});

		expect(sent).toEqual([
			{ method: "GET", url: `${CW_URL}?sortBy=addedAt&sortOrder=desc&limit=25&includeDismissed=true`, body: undefined },
		]);
	});

	test("omits parameters the caller did not supply", async () => {
		const { client, sent } = recordingClient();

		await client.me.listContinueWatching({ sortBy: "title" });

		expect(sent).toEqual([{ method: "GET", url: `${CW_URL}?sortBy=title`, body: undefined }]);
	});

	test("sends no limit when the caller supplies none, so the server default applies", async () => {
		const noArguments = recordingClient();
		const withoutLimit = recordingClient();

		await noArguments.client.me.listContinueWatching();
		await withoutLimit.client.me.listContinueWatching({ sortBy: "title" });

		expect(noArguments.sent).toEqual([{ method: "GET", url: CW_URL, body: undefined }]);
		expect(withoutLimit.sent).toEqual([{ method: "GET", url: `${CW_URL}?sortBy=title`, body: undefined }]);
		expect(new URL(noArguments.sent[0]?.url ?? "").searchParams.has("limit")).toBe(false);
		expect(new URL(withoutLimit.sent[0]?.url ?? "").searchParams.has("limit")).toBe(false);
	});
});

describe("continue-watching item contract", () => {
	test("a paused item validates with its dismissal timestamp", () => {
		const item: ContinueWatchingItem = {
			mediaFileId: "file-1",
			metadata: { id: "meta-1", title: "Bravo", type: "movie" },
			backdropId: "backdrop-1",
			backdropUpdatedAt: "2026-01-05T00:00:00.000Z",
			episode: null,
			position: 600,
			duration: 3600,
			progressPercent: 16.7,
			pinned: true,
			dismissedAt: "2026-01-06T00:00:00Z",
		};

		expect(Value.Check(ContinueWatchingItemSchema, item)).toBe(true);
		expect(Value.Check(ContinueWatchingResponseSchema, { data: [item] })).toBe(true);
	});

	test("a dismissedAt of null validates", () => {
		const item: ContinueWatchingItem = {
			mediaFileId: "file-2",
			metadata: { id: "meta-2", title: "Delta", type: "tv_show" },
			backdropId: null,
			backdropUpdatedAt: null,
			episode: { title: "Pilot", episodeNumber: 1, seasonNumber: 1, absoluteNumber: null },
			position: 30,
			duration: 120,
			progressPercent: 25,
			pinned: false,
			dismissedAt: null,
		};

		expect(Value.Check(ContinueWatchingItemSchema, item)).toBe(true);
	});

	test("an item from a response without dismissed data stays valid", () => {
		const item: ContinueWatchingItem = {
			mediaFileId: "file-3",
			metadata: { id: "meta-3", title: "Echo", type: "movie" },
			backdropId: null,
			backdropUpdatedAt: null,
			episode: null,
			position: 120,
			duration: 240,
			progressPercent: 50,
			pinned: false,
		};

		expect(Value.Check(ContinueWatchingItemSchema, item)).toBe(true);
	});

	test("an item without the pinned flag the server always sends does not validate", () => {
		const item: ContinueWatchingItem = {
			mediaFileId: "file-4",
			metadata: { id: "meta-4", title: "Foxtrot", type: "movie" },
			backdropId: null,
			backdropUpdatedAt: null,
			episode: null,
			position: 10,
			duration: 100,
			progressPercent: 10,
			pinned: true,
		};
		const { pinned: _pinned, ...withoutPin } = item;

		expect(Value.Check(ContinueWatchingItemSchema, withoutPin)).toBe(false);
		expect(Value.Check(ContinueWatchingResponseSchema, { data: [withoutPin] })).toBe(false);
	});
});

describe("continue-watching state requests", () => {
	test("dismissing sends a PATCH with dismissed true to the title's route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.updateContinueWatchingState("meta-1", { dismissed: true });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/meta-1`, body: { dismissed: true } }]);
	});

	test("restoring sends a PATCH with dismissed false to the title's route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.updateContinueWatchingState("meta-2", { dismissed: false });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/meta-2`, body: { dismissed: false } }]);
	});

	test("pinning through the state PATCH sends pinned true to the title's route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.updateContinueWatchingState("meta-3", { pinned: true });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/meta-3`, body: { pinned: true } }]);
	});

	test("dismissing and unpinning in one PATCH sends both fields", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.updateContinueWatchingState("meta-4", { dismissed: true, pinned: false });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/meta-4`, body: { dismissed: true, pinned: false } }]);
	});

	test("the state schema requires at least one of dismissed or pinned", () => {
		expect(Value.Check(UpdateContinueWatchingStateSchema, {})).toBe(false);
		expect(Value.Check(UpdateContinueWatchingStateSchema, { dismissed: true })).toBe(true);
		expect(Value.Check(UpdateContinueWatchingStateSchema, { dismissed: false })).toBe(true);
		expect(Value.Check(UpdateContinueWatchingStateSchema, { pinned: true })).toBe(true);
		expect(Value.Check(UpdateContinueWatchingStateSchema, { dismissed: true, pinned: false })).toBe(true);
		expect(Value.Check(UpdateContinueWatchingStateSchema, { dismissed: "yes" })).toBe(false);
	});

	test("pinning sends a PUT to the pin route and unpinning a DELETE, with no body", async () => {
		const { client, sent } = recordingClient();

		await client.me.pinContinueWatching("meta-5");
		await client.me.unpinContinueWatching("meta-5");

		expect(sent).toEqual([
			{ method: "PUT", url: `${BASE_URL}/me/continue-watching/meta-5/pin`, body: undefined },
			{ method: "DELETE", url: `${BASE_URL}/me/continue-watching/meta-5/pin`, body: undefined },
		]);
	});

	test("removing a title from Continue Watching sends a DELETE to the title's route with no body", async () => {
		const { client, sent } = recordingClient();

		await client.me.deleteContinueWatching("meta/6 ?#");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/continue-watching/meta%2F6%20%3F%23`, body: undefined }]);
	});

	test("encodes metadata ids that contain path or query characters", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.updateContinueWatchingState("meta/1 ?#2", { dismissed: true });
		await client.me.updateContinueWatchingState("meta/1 ?#2", { dismissed: false });

		expect(sent).toEqual([
			{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/meta%2F1%20%3F%232`, body: { dismissed: true } },
			{ method: "PATCH", url: `${BASE_URL}/me/continue-watching/meta%2F1%20%3F%232`, body: { dismissed: false } },
		]);
	});
});
