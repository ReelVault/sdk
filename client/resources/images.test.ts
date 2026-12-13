import { describe, expect, test } from "bun:test";
import { ReelVaultClient, ReelVaultValidationError } from "../index";

// The URL builder serializes query values like every other client call: a
// non-finite width must refuse locally with the parameter path, not reach an
// <img> load as width=NaN.
const client = new ReelVaultClient({
	baseUrl: "https://reelvault.test",
	fetcher: () => Promise.resolve(Response.json({})),
});

describe("images URL builder", () => {
	test("builds the absolute image URL with the given dimensions", () => {
		expect(client.images.getUrlById("img-1", { width: 256, height: 128, quality: 75 })).toBe(
			"https://reelvault.test/v1/images/img-1?width=256&height=128&quality=75",
		);
	});

	test("omits absent dimensions", () => {
		expect(client.images.getUrlById("img-1", { width: 256 })).toBe("https://reelvault.test/v1/images/img-1?width=256");
		expect(client.images.getUrlById("img-1")).toBe("https://reelvault.test/v1/images/img-1");
	});

	test("refuses a non-finite dimension as a validation error naming the parameter", () => {
		for (const width of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
			let failure: unknown;
			try {
				client.images.getUrlById("img-1", { width });
			} catch (error) {
				failure = error;
			}
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) expect(failure.errors).toMatchObject([{ path: "width" }]);
		}
	});
});
