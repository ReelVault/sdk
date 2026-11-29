import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type ApiErrorResponse, ApiErrorResponseSchema, ApiProblemErrorSchema } from "./api";

/**
 * The error envelope is shared with the server. RFC 9457 members are additive:
 * a legacy body stays valid and none of them become required.
 */

const legacy = { statusCode: 422, code: "validation.failed" };

describe("API error response schema", () => {
	test("accepts a legacy body with no problem members", () => {
		expect(Value.Check(ApiErrorResponseSchema, legacy)).toBe(true);
	});

	test("accepts a problem body alongside the legacy fields", () => {
		const body = {
			...legacy,
			type: "https://reelvault.org/problems/validation-failed",
			title: "Validation failed",
			status: 422,
			detail: "One or more fields are invalid.",
			instance: "/v1/metadata",
			params: { field: "title" },
			details: { hint: "shorten it" },
			requestId: "req-123",
			errors: [
				{ pointer: "/title", code: "too_long", detail: "Must be at most 200 characters" },
				{ parameter: "limit", code: "out_of_range" },
			],
		};

		expect(Value.Check(ApiErrorResponseSchema, body)).toBe(true);
	});

	test("problem members keep their types and the legacy constraints still apply", () => {
		expect(Value.Check(ApiErrorResponseSchema, { ...legacy, type: 7 })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...legacy, status: "422" })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...legacy, errors: [{ pointer: 3 }] })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...legacy, statusCode: 399 })).toBe(false);
		expect(Value.Check(ApiProblemErrorSchema, {})).toBe(true);
	});

	test("the public type exposes the problem members", () => {
		const response: ApiErrorResponse = {
			...legacy,
			type: "about:blank",
			title: "Unprocessable",
			status: 422,
			detail: "Invalid title",
			instance: "/v1/metadata",
			errors: [{ parameter: "title", detail: "Too long" }],
		};

		expect(response.errors?.[0]?.parameter).toBe("title");
	});
});
