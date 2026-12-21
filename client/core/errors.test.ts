import { describe, expect, test } from "bun:test";

import { ERROR_CODES } from "@sdk/common/errors.constants";

import { ReelVaultError } from "./errors";

describe("ReelVaultError code catalog", () => {
	test("a catalogued code fills both the narrowed and the raw field", () => {
		const error = new ReelVaultError(404, "Not Found", { code: ERROR_CODES.notFound }, "http://reelvault.test/v1/x");

		expect(error.code).toBe("not_found");
		expect(error.rawCode).toBe("not_found");
		expect(error.toJSON()).toMatchObject({ code: "not_found", rawCode: "not_found" });
	});

	test("an uncatalogued plugin code stays readable through rawCode", () => {
		const error = new ReelVaultError(409, "Conflict", { code: "acme.quota_exceeded", params: { limit: 3 } }, "http://reelvault.test/v1/x");

		expect(error.code).toBeUndefined();
		expect(error.rawCode).toBe("acme.quota_exceeded");
		expect(error.params).toEqual({ limit: 3 });
	});

	test("a missing, empty or non-string code leaves both fields unset", () => {
		for (const data of [undefined, null, "code", {}, { code: "" }, { code: 7 }]) {
			const error = new ReelVaultError(500, "Error", data, "http://reelvault.test/v1/x");

			expect(error.code).toBeUndefined();
			expect(error.rawCode).toBeUndefined();
		}
	});
});
