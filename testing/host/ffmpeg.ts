import type { ExtractedFrame, ExtractedSprite, FrameExtractionRequest, SpriteExtractionRequest } from "../../plugin/media-analysis";
import { fail } from "../errors";
import type { PluginTestHostFfmpegAnalyseResult } from "../types";

export interface FfmpegAnalyseResult {
	exitCode: number;
	stderr: string;
	stdout?: Uint8Array;
}

// Request bounds mirror the server's ffmpeg configuration defaults
// (`request-validation.guard.ts` on the server); the test host cannot read that config.
const MIN_FRAME_DIMENSION = 64;
const MAX_FRAME_DIMENSION = 3840;
const MAX_SPRITE_FRAMES = 100;
const MAX_SPRITE_WIDTH = 1920;
const MAX_SPRITE_HEIGHT = 1080;
const MAX_SPRITE_PIXELS = 16_000_000;

function invalidRequest(message: string): never {
	return fail("validation", "plugin.ffmpeg.invalid_request", message);
}

function assertFormat(format: string | undefined, kind: string): void {
	if (format !== undefined && format !== "webp" && format !== "jpeg") {
		invalidRequest(`${kind} extraction failed: 'format' (${format}) must be 'webp' or 'jpeg'.`);
	}
}

/** The frame-extraction checks the production capability runs before ffmpeg; an invalid request is refused, never stubbed. */
export function assertFrameExtractionRequest(request: FrameExtractionRequest): void {
	if (!request.mediaFileId) invalidRequest("Frame extraction failed: 'mediaFileId' is required.");
	if (!Number.isFinite(request.timeMs) || request.timeMs < 0) {
		invalidRequest(`Frame extraction failed: 'timeMs' must be a non-negative finite number (received: ${request.timeMs}).`);
	}
	assertFormat(request.format, "Frame");

	if (
		request.width !== undefined &&
		(!Number.isInteger(request.width) || request.width < MIN_FRAME_DIMENSION || request.width > MAX_FRAME_DIMENSION)
	) {
		invalidRequest(
			`Frame extraction failed: 'width' (${request.width}) must be an integer between ${MIN_FRAME_DIMENSION} and ${MAX_FRAME_DIMENSION} px.`,
		);
	}
}

/** The sprite-extraction checks the production capability runs before ffmpeg; an invalid request is refused, never stubbed. */
export function assertSpriteExtractionRequest(request: SpriteExtractionRequest): void {
	if (!request.mediaFileId) invalidRequest("Sprite extraction failed: 'mediaFileId' is required.");
	if (!Array.isArray(request.timeMs) || request.timeMs.length === 0) {
		invalidRequest("Sprite extraction failed: 'timeMs' array cannot be empty.");
	}
	if (request.timeMs.length > MAX_SPRITE_FRAMES) {
		invalidRequest(
			`Sprite extraction failed: 'timeMs' contains ${request.timeMs.length} frames, which exceeds the max limit of ${MAX_SPRITE_FRAMES} frames per sprite sheet.`,
		);
	}
	if (request.timeMs.some((timeMs) => !Number.isFinite(timeMs) || timeMs < 0)) {
		invalidRequest("Sprite extraction failed: 'timeMs' array must contain only non-negative finite millisecond numbers.");
	}
	assertFormat(request.format, "Sprite");

	if (
		!(Number.isInteger(request.width) && Number.isInteger(request.height)) ||
		request.width < MIN_FRAME_DIMENSION ||
		request.width > MAX_SPRITE_WIDTH ||
		request.height < MIN_FRAME_DIMENSION ||
		request.height > MAX_SPRITE_HEIGHT
	) {
		invalidRequest(
			`Sprite extraction failed: frame dimensions (${request.width}x${request.height}) must be integers from ${MIN_FRAME_DIMENSION}px to ${MAX_SPRITE_WIDTH}x${MAX_SPRITE_HEIGHT}px.`,
		);
	}

	if (!Number.isInteger(request.columns) || request.columns < 1 || request.columns > request.timeMs.length) {
		invalidRequest(
			`Sprite extraction failed: 'columns' (${request.columns}) must be an integer between 1 and the total frame count (${request.timeMs.length}).`,
		);
	}

	const rows = Math.ceil(request.timeMs.length / request.columns);
	const totalPixels = request.width * request.columns * request.height * rows;
	if (totalPixels > MAX_SPRITE_PIXELS) {
		invalidRequest(
			`Sprite extraction failed: total sprite resolution (${totalPixels} pixels) exceeds the maximum limit of ${MAX_SPRITE_PIXELS} pixels.`,
		);
	}
}

/** A seeded frame as the capability returns it: byte content is copied so caller mutation cannot corrupt the seed. */
export function copyExtractedFrame(frame: ExtractedFrame): ExtractedFrame {
	return {
		content: frame.content instanceof Uint8Array ? new Uint8Array(frame.content) : frame.content,
		contentType: frame.contentType,
	};
}

/** A seeded sprite as the capability returns it: byte content is copied so caller mutation cannot corrupt the seed. */
export function copyExtractedSprite(sprite: ExtractedSprite): ExtractedSprite {
	return {
		...copyExtractedFrame(sprite),
		frameWidth: sprite.frameWidth,
		frameHeight: sprite.frameHeight,
		columns: sprite.columns,
		rows: sprite.rows,
	};
}

/** The stored analyse result as the capability returns it; an unset result is a clean, empty run. */
export function toFfmpegAnalyseResult(result: PluginTestHostFfmpegAnalyseResult | null | undefined): FfmpegAnalyseResult {
	if (!result) return { exitCode: 0, stderr: "" };

	return {
		exitCode: result.exitCode,
		stderr: result.stderr ?? "",
		...(result.stdout === undefined ? {} : { stdout: new Uint8Array(result.stdout) }),
	};
}
