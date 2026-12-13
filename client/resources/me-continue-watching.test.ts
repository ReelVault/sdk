import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
	type ContinueWatchingItem,
	ContinueWatchingItemSchema,
	ContinueWatchingResponseSchema,
	type ContinueWatchingSortBy,
} from "../../common";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

/** Continue-watching sorting, pins and paused titles are server-side contracts of GET /v1/me/continue-watching. */

const ORIGIN = "http://reelvault.test";
const BASE_URL = `${ORIGIN}/v1`;
const CW_URL = `${BASE_URL}/me/continue-watching`;

interface SentRequest {
	method: string;
	url: string;
}

function recordingClient(response?: unknown) {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({ method: options.method ?? "GET", url });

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

			await client.me.getContinueWatching({ sortBy });

			expect(sent[0]?.method).toBe("GET");
			expect(new URL(sent[0]?.url ?? "").searchParams.get("sortBy")).toBe(expected);
		}
	});

	test("sends the requested sort direction", async () => {
		const ascending = recordingClient();
		const descending = recordingClient();

		await ascending.client.me.getContinueWatching({ sortOrder: "asc" });
		await descending.client.me.getContinueWatching({ sortOrder: "desc" });

		expect(new URL(ascending.sent[0]?.url ?? "").searchParams.get("sortOrder")).toBe("asc");
		expect(new URL(descending.sent[0]?.url ?? "").searchParams.get("sortOrder")).toBe("desc");
	});

	test("sends the paused-title flag as a boolean query value", async () => {
		const included = recordingClient();
		const excluded = recordingClient();

		await included.client.me.getContinueWatching({ includeDismissed: true });
		await excluded.client.me.getContinueWatching({ includeDismissed: false });

		expect(new URL(included.sent[0]?.url ?? "").searchParams.get("includeDismissed")).toBe("true");
		expect(new URL(excluded.sent[0]?.url ?? "").searchParams.get("includeDismissed")).toBe("false");
	});

	test("serializes a combined sorting, limit and paused-title query", async () => {
		const { client, sent } = recordingClient();

		await client.me.getContinueWatching({
			sortBy: "pinned",
			sortOrder: "desc",
			limit: 25,
			includeDismissed: true,
		});

		expect(sent).toEqual([{ method: "GET", url: `${CW_URL}?sortBy=pinned&sortOrder=desc&limit=25&includeDismissed=true` }]);
	});

	test("omits parameters the caller did not supply", async () => {
		const { client, sent } = recordingClient();

		await client.me.getContinueWatching({ sortBy: "title" });

		expect(sent).toEqual([{ method: "GET", url: `${CW_URL}?sortBy=title` }]);
	});

	test("sends no limit when the caller supplies none, so the server default applies", async () => {
		const noArguments = recordingClient();
		const withoutLimit = recordingClient();

		await noArguments.client.me.getContinueWatching();
		await withoutLimit.client.me.getContinueWatching({ sortBy: "title" });

		expect(noArguments.sent).toEqual([{ method: "GET", url: CW_URL }]);
		expect(withoutLimit.sent).toEqual([{ method: "GET", url: `${CW_URL}?sortBy=title` }]);
		expect(new URL(noArguments.sent[0]?.url ?? "").searchParams.has("limit")).toBe(false);
		expect(new URL(withoutLimit.sent[0]?.url ?? "").searchParams.has("limit")).toBe(false);
	});
});

describe("continue-watching item contract", () => {
	test("a paused, pinned item validates with its dismissal timestamp", () => {
		const item: ContinueWatchingItem = {
			mediaFileId: "file-1",
			metadata: { id: "meta-1", title: "Bravo", type: "movie" },
			backdropId: "backdrop-1",
			backdropUpdatedAt: new Date("2026-01-05T00:00:00Z"),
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

	test("a dismissedAt of null and a false pin validate", () => {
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
			pinned: true,
		};

		expect(Value.Check(ContinueWatchingItemSchema, item)).toBe(true);
	});
});

describe("continue-watching pin requests", () => {
	test("pinning sends a PUT to the title's pin route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.pinContinueWatching("meta-1");

		expect(sent).toEqual([{ method: "PUT", url: `${BASE_URL}/me/continue-watching/meta-1/pin` }]);
	});

	test("unpinning sends a DELETE to the title's pin route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.unpinContinueWatching("meta-2");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/continue-watching/meta-2/pin` }]);
	});

	test("encodes metadata ids that contain path or query characters", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.me.pinContinueWatching("meta/1 ?#2");
		await client.me.unpinContinueWatching("meta/1 ?#2");

		expect(sent).toEqual([
			{ method: "PUT", url: `${BASE_URL}/me/continue-watching/meta%2F1%20%3F%232/pin` },
			{ method: "DELETE", url: `${BASE_URL}/me/continue-watching/meta%2F1%20%3F%232/pin` },
		]);
	});
});
