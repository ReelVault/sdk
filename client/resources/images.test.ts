import { describe, expect, test } from "bun:test";

import { BASE_URL, binaryClient, recordingClient } from "../../tests/helpers/recording-client";
import { imageUrl, ReelVaultClient, ReelVaultValidationError } from "../index";

// The URL builder serializes query values like every other client call: a
// non-finite width must refuse locally with the parameter path, not reach an
// <img> load as width=NaN.
const client = new ReelVaultClient({
	baseUrl: "https://reelvault.test",
	fetcher: () => Promise.resolve(Response.json({})),
});

describe("images URL builder", () => {
	test("builds the absolute image URL with the given dimensions", () => {
		expect(client.images.getUrl("img-1", { width: 256, height: 128, quality: 75 })).toBe(
			"https://reelvault.test/v1/images/img-1?width=256&height=128&quality=75",
		);
	});

	test("the pure helper builds the versioned path with the id as one segment, like getUrl", () => {
		expect(imageUrl("img-1")).toBe("/v1/images/img-1");
		expect(imageUrl("img/1")).toBe("/v1/images/img%2F1");
		expect(imageUrl("a..b")).toBe("/v1/images/a..b");
		expect(client.images.getUrl("img/1")).toBe("https://reelvault.test/v1/images/img%2F1");
	});

	test("the pure helper refuses an id getUrl refuses", () => {
		for (const imageId of ["", ".", "..", "%2e%2e", ".%2e", "\uD800"]) {
			expect(() => imageUrl(imageId)).toThrow(ReelVaultValidationError);
			expect(() => client.images.getUrl(imageId)).toThrow(ReelVaultValidationError);
		}
	});

	test("omits absent dimensions", () => {
		expect(client.images.getUrl("img-1", { width: 256 })).toBe("https://reelvault.test/v1/images/img-1?width=256");
		expect(client.images.getUrl("img-1")).toBe("https://reelvault.test/v1/images/img-1");
	});

	test("get reads the encoded image route with the resize query as a blob", async () => {
		const { client, sent } = binaryClient(new TextEncoder().encode("png-bytes"), "image/png");

		const result = await client.images.get("img/1", { width: 256, height: 128, quality: 75 });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/images/img%2F1?width=256&height=128&quality=75`, body: undefined }]);
		expect(result).toBeInstanceOf(Blob);
		expect(await result.text()).toBe("png-bytes");
	});

	test("delete sends no deleteFile query — the server always removes the file", async () => {
		const { client: deleting, sent } = recordingClient();

		await deleting.images.delete("img/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/images/img%2F1`, body: undefined }]);
	});

	test("delete takes request options as its second argument", async () => {
		const { client: deleting, sent } = recordingClient();

		await deleting.images.delete("img-1", { timeoutMs: 123 });

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/images/img-1`, body: undefined }]);
	});

	test("refuses an id that cannot be encoded as a validation error naming the target URL instead of throwing from the encoder", () => {
		let failure: unknown;
		try {
			client.images.getUrl("\uD800");
		} catch (error) {
			failure = error;
		}

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		if (failure instanceof ReelVaultValidationError) expect(failure.url).toBe("https://reelvault.test/v1/images/");
	});

	test("refuses a non-finite dimension as a validation error naming the parameter", () => {
		for (const width of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
			let failure: unknown;
			try {
				client.images.getUrl("img-1", { width });
			} catch (error) {
				failure = error;
			}
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "width" }]);
				expect(failure.url).toBe("https://reelvault.test/v1/images/img-1");
			}
		}
	});
});
