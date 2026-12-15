import { describe, expect, test } from "bun:test";
import { validateCronExpression, validateFrameExtractionRequest, validateSpriteExtractionRequest } from "./validation";

describe("validateFrameExtractionRequest", () => {
	test("accepts a minimal valid request and rejects each bound with the production message", () => {
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0 })).toBeNull();
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 1000, width: 3840 })).toBeNull();

		expect(validateFrameExtractionRequest({ mediaFileId: "", timeMs: 0 })).toBe("Frame extraction failed: 'mediaFileId' is required.");
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: -1 })).toBe(
			"Frame extraction failed: 'timeMs' must be a non-negative finite number (received: -1).",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: Number.NaN })).toBe(
			"Frame extraction failed: 'timeMs' must be a non-negative finite number (received: NaN).",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0, width: 63 })).toBe(
			"Frame extraction failed: 'width' (63) must be an integer between 64 and 3840 px.",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0, width: 3841 })).toBe(
			"Frame extraction failed: 'width' (3841) must be an integer between 64 and 3840 px.",
		);
		expect(validateFrameExtractionRequest({ mediaFileId: "mf-1", timeMs: 0, width: 100.5 })).toBe(
			"Frame extraction failed: 'width' (100.5) must be an integer between 64 and 3840 px.",
		);
	});
});

describe("validateSpriteExtractionRequest", () => {
	const valid = { mediaFileId: "mf-1", timeMs: [0, 1000], width: 320, height: 180, columns: 2 };

	test("accepts a valid request and rejects each bound with the production message", () => {
		expect(validateSpriteExtractionRequest(valid)).toBeNull();

		expect(validateSpriteExtractionRequest({ ...valid, mediaFileId: "" })).toBe("Sprite extraction failed: 'mediaFileId' is required.");
		expect(validateSpriteExtractionRequest({ ...valid, timeMs: [] })).toBe("Sprite extraction failed: 'timeMs' array cannot be empty.");
		expect(validateSpriteExtractionRequest({ ...valid, timeMs: Array.from({ length: 101 }, (_, index) => index), columns: 1 })).toBe(
			"Sprite extraction failed: 'timeMs' contains 101 frames, which exceeds the max limit of 100 frames per sprite sheet.",
		);
		expect(validateSpriteExtractionRequest({ ...valid, timeMs: [0, -1] })).toBe(
			"Sprite extraction failed: 'timeMs' array must contain only non-negative finite millisecond numbers.",
		);
		expect(validateSpriteExtractionRequest({ ...valid, width: 1921 })).toBe(
			"Sprite extraction failed: frame dimensions (1921x180) must be integers from 64px to 1920x1080px.",
		);
		expect(validateSpriteExtractionRequest({ ...valid, columns: 3 })).toBe(
			"Sprite extraction failed: 'columns' (3) must be an integer between 1 and the total frame count (2).",
		);
		// 1920x1080 in a 10x10 grid is 207,360,000 pixels, past the 16,000,000 cap.
		expect(
			validateSpriteExtractionRequest({
				mediaFileId: "mf-1",
				timeMs: Array.from({ length: 100 }, (_, index) => index),
				width: 1920,
				height: 1080,
				columns: 10,
			}),
		).toBe("Sprite extraction failed: total sprite resolution (207360000 pixels) exceeds the maximum limit of 16000000 pixels.");
	});
});

describe("validateCronExpression", () => {
	test("accepts valid expressions and rejects malformed ones with the production message", () => {
		for (const expression of ["* * * * *", "0 9 * * 1-5", "*/15 0-23/2 1,15 * 0", "30 4 1 * *"]) {
			expect(validateCronExpression(expression)).toBeNull();
		}

		for (const expression of [
			"61 * * * *",
			"* * * *",
			"* * * * * *",
			"*/0 * * * *",
			"*/2/3 * * * *",
			"1-2-3 * * * *",
			"5-1 * * * *",
			"0 24 * * *",
		]) {
			expect(validateCronExpression(expression)).toBe(`Invalid cron expression: ${expression}`);
		}
	});
});
