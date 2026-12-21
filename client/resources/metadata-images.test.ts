import { describe, expect, test } from "bun:test";

import { BASE_URL, ORIGIN, recordingClient } from "../../tests/helpers/recording-client";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

describe("metadata image client", () => {
	test("uploadImage sends the file as multipart field 'file' with PUT to the per-kind route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.metadata.uploadImage("meta-1", "logo", new Blob(["png"], { type: "image/png" }));

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("PUT");
		expect(sent[0]?.url).toBe(`${BASE_URL}/metadata/meta-1/images/logo`);
		expect(sent[0]?.body).toBeInstanceOf(FormData);
		const form = sent[0]?.body as FormData;
		expect(form.get("type")).toBeNull();
		const uploaded = form.get("file");
		expect(uploaded).toBeInstanceOf(Blob);
		expect((uploaded as Blob).type).toBe("image/png");
	});

	test("uploadImage is sent exactly once when the server answers a retryable failure", async () => {
		let calls = 0;
		const fetcher: Fetcher = () => {
			calls++;

			return Promise.resolve(
				Response.json({ type: "about:blank", status: 503, statusCode: 503, code: "server.unavailable" }, { status: 503 }),
			);
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		await expect(client.metadata.uploadImage("meta-1", "logo", new Blob(["png"], { type: "image/png" }))).rejects.toMatchObject({
			name: "ReelVaultError",
			status: 503,
		});
		expect(calls).toBe(1);
	});

	test("selectImage sends a logo selection as JSON to the per-kind route", async () => {
		const { client, sent } = recordingClient({ success: true });
		const body = { providerId: "tmdb", type: "logo" as const, url: "https://images.test/logo.png" };

		await client.metadata.selectImage("meta-1", body);

		expect(sent).toEqual([
			{ method: "PUT", url: `${BASE_URL}/metadata/meta-1/images/logo`, body: { providerId: "tmdb", url: "https://images.test/logo.png" } },
		]);
	});

	test("listImageCandidates reads the encoded title's candidates route", async () => {
		const { client, sent } = recordingClient([{ providerId: "tmdb", type: "logo", url: "https://images.test/logo.png" }]);

		const result = await client.metadata.listImageCandidates("meta/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata/meta%2F1/image-candidates`, body: undefined }]);
		expect(result[0]?.url).toBe("https://images.test/logo.png");
	});
});
