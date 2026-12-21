import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { CreateSubtitleRequestSchema, UpdateSubtitleRequestSchema } from "./subtitles";

describe("subtitle request language and label limits", () => {
	test("update refuses clearing the language and keeps the 2-16 character rule", () => {
		expect(Value.Check(UpdateSubtitleRequestSchema, { language: "en" })).toBe(true);
		expect(Value.Check(UpdateSubtitleRequestSchema, { language: "en-US" })).toBe(true);
		expect(Value.Check(UpdateSubtitleRequestSchema, { language: "" })).toBe(false);
		expect(Value.Check(UpdateSubtitleRequestSchema, { language: "e" })).toBe(false);
		expect(Value.Check(UpdateSubtitleRequestSchema, { language: "x".repeat(17) })).toBe(false);
	});

	test("update bounds the label and still accepts an empty patch", () => {
		expect(Value.Check(UpdateSubtitleRequestSchema, {})).toBe(true);
		expect(Value.Check(UpdateSubtitleRequestSchema, { label: "English" })).toBe(true);
		expect(Value.Check(UpdateSubtitleRequestSchema, { label: "x".repeat(100) })).toBe(true);
		expect(Value.Check(UpdateSubtitleRequestSchema, { label: "x".repeat(101) })).toBe(false);
	});

	test("create applies the same language and label bounds", () => {
		const valid = { mediaFileId: "mf-1", language: "en", format: "vtt" };

		expect(Value.Check(CreateSubtitleRequestSchema, valid)).toBe(true);
		expect(Value.Check(CreateSubtitleRequestSchema, { ...valid, language: "" })).toBe(false);
		expect(Value.Check(CreateSubtitleRequestSchema, { ...valid, language: "e" })).toBe(false);
		expect(Value.Check(CreateSubtitleRequestSchema, { ...valid, language: "x".repeat(17) })).toBe(false);
		expect(Value.Check(CreateSubtitleRequestSchema, { ...valid, label: "x".repeat(100) })).toBe(true);
		expect(Value.Check(CreateSubtitleRequestSchema, { ...valid, label: "x".repeat(101) })).toBe(false);
	});
});
