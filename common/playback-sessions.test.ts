import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { IdempotencyKeyHeadersSchema, OptionalIdempotencyKeyHeadersSchema } from "./playback-sessions";

describe("idempotency key header bounds", () => {
	test("the mandatory header schema accepts 1-255 characters and refuses missing, empty or longer keys", () => {
		expect(Value.Check(IdempotencyKeyHeadersSchema, { "idempotency-key": "k" })).toBe(true);
		expect(Value.Check(IdempotencyKeyHeadersSchema, { "idempotency-key": "k".repeat(255) })).toBe(true);
		expect(Value.Check(IdempotencyKeyHeadersSchema, {})).toBe(false);
		expect(Value.Check(IdempotencyKeyHeadersSchema, { "idempotency-key": "" })).toBe(false);
		expect(Value.Check(IdempotencyKeyHeadersSchema, { "idempotency-key": "k".repeat(256) })).toBe(false);
	});

	test("the optional header schema accepts an absent key and applies the same 1-255 bound when sent", () => {
		expect(Value.Check(OptionalIdempotencyKeyHeadersSchema, {})).toBe(true);
		expect(Value.Check(OptionalIdempotencyKeyHeadersSchema, { "idempotency-key": "k" })).toBe(true);
		expect(Value.Check(OptionalIdempotencyKeyHeadersSchema, { "idempotency-key": "k".repeat(255) })).toBe(true);
		expect(Value.Check(OptionalIdempotencyKeyHeadersSchema, { "idempotency-key": "" })).toBe(false);
		expect(Value.Check(OptionalIdempotencyKeyHeadersSchema, { "idempotency-key": "k".repeat(256) })).toBe(false);
	});
});
