import { describe, expect, test } from "bun:test";
import { BASE_URL, binaryClient, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the subtitle provider and content methods without a pin
 * yet (`upload`, `bulkDelete` and the lookup are pinned in their own files).
 */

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
