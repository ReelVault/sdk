import { describe, expect, test } from "bun:test";
import { COMPANY_METADATA_DEFAULT_LIMIT, COMPANY_METADATA_MAX_LIMIT } from "./companies.types";
import * as common from "./index";

/**
 * The bound is the server's `ClampedNumeric(1, 100)` route rule plus its
 * service default of 100 (verified in `reelvault/`): the SDK pins the same
 * numbers so client and server cannot drift apart silently.
 */
describe("company metadata limits", () => {
	test("default and max limits are 100", () => {
		expect(COMPANY_METADATA_DEFAULT_LIMIT).toBe(100);
		expect(COMPANY_METADATA_MAX_LIMIT).toBe(100);
	});

	test("both constants are exported from the @reelvault/sdk/common barrel", () => {
		expect(common.COMPANY_METADATA_DEFAULT_LIMIT).toBe(100);
		expect(common.COMPANY_METADATA_MAX_LIMIT).toBe(100);
	});
});
