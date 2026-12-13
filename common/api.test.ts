import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { ApiErrorResponseSchema, ApiProblemErrorSchema } from "./api";

/**
 * The error envelope is shared with the server. The RFC 9457 members `type`
 * and `status` are required; `statusCode` is the optional compat field.
 */

const full = {
	type: "https://reelvault.org/problems/validation-failed",
	title: "Validation failed",
	status: 422,
	detail: "One or more fields are invalid.",
	instance: "/v1/metadata",
	statusCode: 422,
	code: "validation.failed",
	params: { field: "title" },
	details: { hint: "shorten it" },
	requestId: "req-123",
	errors: [
		{ pointer: "/title", code: "too_long", detail: "Must be at most 200 characters" },
		{ parameter: "limit", code: "out_of_range" },
	],
};

describe("API error response schema", () => {
	test("accepts the full 1.7 problem envelope", () => {
		expect(Value.Check(ApiErrorResponseSchema, full)).toBe(true);
	});

	test("accepts the envelope without the compat statusCode", () => {
		const { statusCode: _compat, ...withoutCompat } = full;

		expect(Value.Check(ApiErrorResponseSchema, withoutCompat)).toBe(true);
	});

	test("a body with only statusCode and code does not satisfy the schema", () => {
		expect(Value.Check(ApiErrorResponseSchema, { statusCode: 422, code: "validation.failed" })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...full, type: undefined })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...full, status: undefined })).toBe(false);
	});

	test("problem members keep their types and the compat constraints still apply", () => {
		expect(Value.Check(ApiErrorResponseSchema, { ...full, type: 7 })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...full, status: "422" })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...full, errors: [{ pointer: 3 }] })).toBe(false);
		expect(Value.Check(ApiErrorResponseSchema, { ...full, statusCode: 399 })).toBe(false);
		expect(Value.Check(ApiProblemErrorSchema, {})).toBe(true);
	});
});
