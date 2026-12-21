import { describe, expect, expectTypeOf, test } from "bun:test";

import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the `me` methods without a pin yet: a recording fetcher
 * makes method, URL, query and body the observable result, so a route
 * regression fails here instead of at a consumer. The account, session,
 * two-factor, continue-watching, title-history and export methods, `rate`,
 * `bulkCreateWatchedHistory/bulkDeleteWatchedHistory` and the preference writes are pinned in their own files.
 */

describe("me account and playback progress", () => {
	test("get reads the current session", async () => {
		const { client, sent } = recordingClient();

		await client.me.get();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me`, body: undefined }]);
	});

	test("getPlaybackProgress sends metadataId, fields and include as query values", async () => {
		const { client, sent } = recordingClient({ completedEpisodes: 2 });

		const result = await client.me.getPlaybackProgress({ metadataId: "meta/1", fields: "completedEpisodes", include: ["fileProgress"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/playback-progress");
		expect(url.searchParams.get("metadataId")).toBe("meta/1");
		expect(url.searchParams.get("fields")).toBe("completedEpisodes");
		expect(url.searchParams.get("include")).toBe("fileProgress");
		expectTypeOf(result).toEqualTypeOf<{ completedEpisodes: number }>();
	});

	test("updatePlaybackProgress puts the raw progress body for the encoded media file id", async () => {
		const { client, sent } = recordingClient();

		await client.me.updatePlaybackProgress("file/1", { position: 120, audioLanguage: "en", subtitleLanguage: null });

		expect(sent).toEqual([
			{
				method: "PUT",
				url: `${BASE_URL}/me/playback-progress/file%2F1`,
				body: { position: 120, audioLanguage: "en", subtitleLanguage: null },
			},
		]);
	});

	test("resetPlaybackProgress deletes with the scope only when one is given", async () => {
		const scoped = recordingClient();
		const unscoped = recordingClient();

		await scoped.client.me.resetPlaybackProgress("file/1", { scope: "file" });
		await unscoped.client.me.resetPlaybackProgress("file/2");

		expect(scoped.sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/playback-progress/file%2F1?scope=file`, body: undefined }]);
		expect(unscoped.sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/playback-progress/file%2F2`, body: undefined }]);
	});

	test("getPlaybackSuggestions reads the encoded title route", async () => {
		const { client, sent } = recordingClient();

		await client.me.getPlaybackSuggestions("meta/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/playback-suggestions/meta%2F1`, body: undefined }]);
	});

	test("getPlaybackSuggestionsBatch joins the ids into one metadataIds query value", async () => {
		const { client, sent } = recordingClient();

		await client.me.getPlaybackSuggestionsBatch(["meta-1", "meta-2"]);

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/playback-suggestions");
		expect(url.searchParams.get("metadataIds")).toBe("meta-1,meta-2");
	});
});

describe("me watched history, insights and wrapped", () => {
	test("listWatchedHistory sends the cursor and repeats the include key", async () => {
		const { client, sent } = recordingClient({ data: [], page: 1, limit: 20, total: 0, totalPages: 0, hasMore: false });

		await client.me.listWatchedHistory({ cursor: "cur-1", limit: 20, include: ["metadata", "episode"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/watched-history");
		expect(url.searchParams.get("cursor")).toBe("cur-1");
		expect(url.searchParams.get("limit")).toBe("20");
		expect(url.searchParams.getAll("include")).toEqual(["metadata", "episode"]);
	});

	test("syncWatchedHistory posts the viewing as given", async () => {
		const { client, sent } = recordingClient();

		await client.me.syncWatchedHistory({ mediaFileId: "file-1", durationWatched: 600, isFullWatch: true });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/watched-history`, body: { mediaFileId: "file-1", durationWatched: 600, isFullWatch: true } },
		]);
	});

	test("clearWatchedHistory deletes the whole history", async () => {
		const { client, sent } = recordingClient();

		await client.me.clearWatchedHistory();

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/watched-history`, body: undefined }]);
	});

	test("getInsights sends the range as a query value", async () => {
		const { client, sent } = recordingClient();

		await client.me.getInsights("30d");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/insights?range=30d`, body: undefined }]);
	});

	test("getWrapped sends the year only when one is given", async () => {
		const withYear = recordingClient();
		const withoutYear = recordingClient();

		await withYear.client.me.getWrapped(2025);
		await withoutYear.client.me.getWrapped();

		expect(withYear.sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/wrapped?year=2025`, body: undefined }]);
		expect(withoutYear.sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/wrapped`, body: undefined }]);
	});
});

describe("me ratings, series and media-file preferences", () => {
	test("listRatings sends paging, fields and include=metadata as query values", async () => {
		const { client, sent } = recordingClient({ data: [], page: 1, limit: 20, total: 0, totalPages: 0, hasMore: false });

		await client.me.listRatings({ page: 1, limit: 20, fields: "id,title", include: ["metadata"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/ratings");
		expect(url.searchParams.get("page")).toBe("1");
		expect(url.searchParams.get("limit")).toBe("20");
		expect(url.searchParams.get("fields")).toBe("id,title");
		expect(url.searchParams.get("include")).toBe("metadata");
	});

	test("deleteRating deletes the encoded title route", async () => {
		const { client, sent } = recordingClient();

		await client.me.deleteRating("meta/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/ratings/meta%2F1`, body: undefined }]);
	});

	test("getSeriesProgress reads the encoded series progress route", async () => {
		const { client, sent } = recordingClient();

		await client.me.getSeriesProgress("meta/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/series/meta%2F1/progress`, body: undefined }]);
	});

	test("getSeriesPreferences reads the encoded series preferences route", async () => {
		const { client, sent } = recordingClient();

		await client.me.getSeriesPreferences("meta/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/series/meta%2F1/preferences`, body: undefined }]);
	});

	test("getMediaFilePreferences reads the track selection from the media-file preferences route", async () => {
		const { client, sent } = recordingClient({ mediaFileId: "file/1", subtitleDelayMs: 0, audioLanguage: "en", subtitleLanguage: null });

		const result = await client.me.getMediaFilePreferences("file/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/media-files/file%2F1/preferences`, body: undefined }]);
		expect(result.audioLanguage).toBe("en");
	});

	test("updateNextUpMaxAgeDays puts the days back, null removing the limit", async () => {
		const { client, sent } = recordingClient({ maxAgeDays: null });

		await client.me.updateNextUpMaxAgeDays(30);
		await client.me.updateNextUpMaxAgeDays(null);

		expect(sent).toEqual([
			{ method: "PUT", url: `${BASE_URL}/me/next-up/rules`, body: { maxAgeDays: 30 } },
			{ method: "PUT", url: `${BASE_URL}/me/next-up/rules`, body: { maxAgeDays: null } },
		]);
	});
});
