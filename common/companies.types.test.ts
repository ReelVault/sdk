import { describe, expect, test } from "bun:test";

import { clampCompanyMetadataLimit, COMPANY_METADATA_DEFAULT_LIMIT, COMPANY_METADATA_MAX_LIMIT } from "./companies.types";
import {
	clampCompanyMetadataLimit as barrelClampLimit,
	COMPANY_METADATA_DEFAULT_LIMIT as barrelDefaultLimit,
	COMPANY_METADATA_MAX_LIMIT as barrelMaxLimit,
} from "./index";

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
		expect(barrelDefaultLimit).toBe(100);
		expect(barrelMaxLimit).toBe(100);
	});

	test("integer limits clamp into 1..100 and non-integers pass through for the server to refuse", () => {
		expect(clampCompanyMetadataLimit(0)).toBe(1);
		expect(clampCompanyMetadataLimit(-5)).toBe(1);
		expect(clampCompanyMetadataLimit(1)).toBe(1);
		expect(clampCompanyMetadataLimit(100)).toBe(100);
		expect(clampCompanyMetadataLimit(101)).toBe(100);
		expect(clampCompanyMetadataLimit(1.5)).toBe(1.5);
		expect(clampCompanyMetadataLimit(Number.NaN)).toBeNaN();
		expect(barrelClampLimit(500)).toBe(100);
	});
});
