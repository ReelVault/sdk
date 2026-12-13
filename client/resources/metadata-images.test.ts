import { describe, expect, test } from "bun:test";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

describe("metadata image client", () => {
	test("uploadImage accepts a logo and sends it as the image type", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.metadata.uploadImage("meta-1", "logo", new Blob(["png"], { type: "image/png" }));

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("POST");
		expect(sent[0]?.url).toBe(`${BASE_URL}/metadata/meta-1/images/upload`);
		expect(sent[0]?.body).toBeInstanceOf(FormData);
		const form = sent[0]?.body as FormData;
		expect(form.get("type")).toBe("logo");
	});

	test("selectImage sends a logo selection as JSON", async () => {
		const { client, sent } = recordingClient({ success: true });
		const body = { providerId: "tmdb", type: "logo" as const, url: "https://images.test/logo.png" };

		await client.metadata.selectImage("meta-1", body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/metadata/meta-1/images/select`, body }]);
	});
});
