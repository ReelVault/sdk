import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { MediaFileWithRelationSchema } from "./media-file.types";

const fullFile = Value.Create(MediaFileWithRelationSchema);

describe("media file stream counts", () => {
	test("accepts projected audio and subtitle counts on a media file", () => {
		expect(Value.Check(MediaFileWithRelationSchema, { ...fullFile, audioStreamCount: 2, subtitleCount: 3 })).toBe(true);
	});

	test("keeps older responses valid without either count", () => {
		expect(Value.Check(MediaFileWithRelationSchema, fullFile)).toBe(true);
	});

	test("refuses negative or fractional stream counts", () => {
		expect(Value.Check(MediaFileWithRelationSchema, { ...fullFile, audioStreamCount: -1 })).toBe(false);
		expect(Value.Check(MediaFileWithRelationSchema, { ...fullFile, subtitleCount: 1.5 })).toBe(false);
	});
});
