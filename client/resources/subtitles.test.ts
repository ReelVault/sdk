import { describe, expect, test } from "bun:test";
import { BASE_URL, binaryClient, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the subtitle methods without a pin yet (`upload` is pinned
 * in feature-contracts.test.ts and `bulkDelete` in contracts.test.ts).
 */

describe("subtitle list and lookup", () => {
	test("getAll reads the paged subtitles route with the filters as query", async () => {
		const { client, sent } = recordingClient({ data: [{ id: "sub-1" }], total: 1, page: 1, limit: 10, hasMore: false });

		const result = await client.subtitles.getAll({ limit: 10, mediaFileId: "file-1", language: "en" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/subtitles?limit=10&mediaFileId=file-1&language=en`, body: undefined }]);
		expect(result.data[0]?.id).toBe("sub-1");
	});

	test("lookup reads the lookup route with the media file and languages as query", async () => {
		const { client, sent } = recordingClient([{ providerId: "opensubtitles", results: [{ id: "r-1", language: "en", format: "vtt" }] }]);

		const result = await client.subtitles.lookup({ mediaFileId: "file-1", language: "en,pl" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/lookup/subtitles?mediaFileId=file-1&language=en%2Cpl`, body: undefined }]);
		expect(result[0]?.results[0]?.id).toBe("r-1");
	});
});

describe("subtitle create, read, update and delete", () => {
	test("create POSTs the JSON body verbatim to the shared subtitles route", async () => {
		const { client, sent } = recordingClient({ id: "sub-1" });
		const body = { mediaFileId: "file-1", language: "en", format: "vtt" };

		const result = await client.subtitles.create(body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/subtitles`, body }]);
		expect(result.id).toBe("sub-1");
	});

	test("getById reads the encoded subtitle route", async () => {
		const { client, sent } = recordingClient({ id: "sub-1" });

		const result = await client.subtitles.getById("sub/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/subtitles/sub%2F1`, body: undefined }]);
		expect(result.id).toBe("sub-1");
	});

	test("update PATCHes the encoded subtitle route with the body verbatim", async () => {
		const { client, sent } = recordingClient({ id: "sub-1", label: "English" });
		const body = { label: "English" };

		const result = await client.subtitles.update("sub/1", body);

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/subtitles/sub%2F1`, body }]);
		expect(result.label).toBe("English");
	});

	test("delete sends DELETE to the encoded subtitle route", async () => {
		const { client, sent } = recordingClient();

		await client.subtitles.delete("sub/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/subtitles/sub%2F1`, body: undefined }]);
	});
});

describe("subtitle providers and content", () => {
	test("listProviders reads the providers route", async () => {
		const { client, sent } = recordingClient([{ id: "opensubtitles", enabled: true }]);

		const result = await client.subtitles.listProviders();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/subtitle-providers`, body: undefined }]);
		expect(result[0]?.id).toBe("opensubtitles");
	});

	test("setProviderEnabled patches the encoded provider route with the enabled flag", async () => {
		const { client, sent } = recordingClient({ id: "provider/1", enabled: false });

		await client.subtitles.setProviderEnabled("provider/1", false);

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/subtitle-providers/provider%2F1`, body: { enabled: false } }]);
	});

	test("downloadFromProvider posts the download body verbatim to the subtitles route", async () => {
		const { client, sent } = recordingClient({ id: "sub-1" });
		const body = { mediaFileId: "file-1", providerId: "opensubtitles", resultId: "result-1" };

		await client.subtitles.downloadFromProvider(body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/subtitles`, body }]);
	});

	test("getContent reads the subtitle text from the encoded content route", async () => {
		const vtt = "WEBVTT\n\n00:00.000 --> 00:01.000\nHello\n";
		const { client, sent } = binaryClient(new TextEncoder().encode(vtt), "text/vtt");

		const result = await client.subtitles.getContent("sub/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/subtitles/sub%2F1/content`, body: undefined }]);
		expect(result).toBe(vtt);
	});
});
