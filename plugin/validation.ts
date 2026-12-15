import {
	PLUGIN_FFMPEG_MAX_FRAME_DIMENSION as MAX_FRAME_DIMENSION,
	PLUGIN_FFMPEG_MAX_SPRITE_FRAMES as MAX_SPRITE_FRAMES,
	PLUGIN_FFMPEG_MAX_SPRITE_HEIGHT as MAX_SPRITE_HEIGHT,
	PLUGIN_FFMPEG_MAX_SPRITE_PIXELS as MAX_SPRITE_PIXELS,
	PLUGIN_FFMPEG_MAX_SPRITE_WIDTH as MAX_SPRITE_WIDTH,
	PLUGIN_FFMPEG_MIN_FRAME_DIMENSION as MIN_FRAME_DIMENSION,
} from "../common/plugin-runtime-limits";
import type { FrameExtractionRequest, SpriteExtractionRequest } from "./media-analysis";

/**
 * Pure request validators shared by the server capability and the in-memory
 * test host, so both refuse exactly the same requests. Each returns the
 * refusal message, or `null` when the request is valid; callers map the
 * message onto their own error type (the server's `DomainError`, the test
 * host's `PluginTestHostError`) with the established code
 * (`plugin.ffmpeg.invalid_request` / `worker.cron_invalid`).
 */

/** The refusal message of a failed validation, or `null` when the request is valid. */
export type PluginValidationMessage = string | null;

/** One refusal, routed through a `string` return so every branch widens alike. */
function invalid(message: string): string {
	return message;
}

/** The frame-extraction bounds check; `null` means the request may run. */
export function validateFrameExtractionRequest(request: FrameExtractionRequest): PluginValidationMessage {
	if (!request.mediaFileId) return invalid("Frame extraction failed: 'mediaFileId' is required.");
	if (!Number.isFinite(request.timeMs) || request.timeMs < 0) {
		return invalid(`Frame extraction failed: 'timeMs' must be a non-negative finite number (received: ${request.timeMs}).`);
	}
	if (
		request.width !== undefined &&
		(!Number.isInteger(request.width) || request.width < MIN_FRAME_DIMENSION || request.width > MAX_FRAME_DIMENSION)
	) {
		return invalid(
			`Frame extraction failed: 'width' (${request.width}) must be an integer between ${MIN_FRAME_DIMENSION} and ${MAX_FRAME_DIMENSION} px.`,
		);
	}

	return null;
}

/** The sprite-extraction bounds check; `null` means the request may run. */
export function validateSpriteExtractionRequest(request: SpriteExtractionRequest): PluginValidationMessage {
	if (!request.mediaFileId) return invalid("Sprite extraction failed: 'mediaFileId' is required.");
	if (!Array.isArray(request.timeMs) || request.timeMs.length === 0) {
		return invalid("Sprite extraction failed: 'timeMs' array cannot be empty.");
	}
	if (request.timeMs.length > MAX_SPRITE_FRAMES) {
		return invalid(
			`Sprite extraction failed: 'timeMs' contains ${request.timeMs.length} frames, which exceeds the max limit of ${MAX_SPRITE_FRAMES} frames per sprite sheet.`,
		);
	}
	if (request.timeMs.some((timeMs) => !Number.isFinite(timeMs) || timeMs < 0)) {
		return invalid("Sprite extraction failed: 'timeMs' array must contain only non-negative finite millisecond numbers.");
	}
	if (
		!(Number.isInteger(request.width) && Number.isInteger(request.height)) ||
		request.width < MIN_FRAME_DIMENSION ||
		request.width > MAX_SPRITE_WIDTH ||
		request.height < MIN_FRAME_DIMENSION ||
		request.height > MAX_SPRITE_HEIGHT
	) {
		return invalid(
			`Sprite extraction failed: frame dimensions (${request.width}x${request.height}) must be integers from ${MIN_FRAME_DIMENSION}px to ${MAX_SPRITE_WIDTH}x${MAX_SPRITE_HEIGHT}px.`,
		);
	}

	if (!Number.isInteger(request.columns) || request.columns < 1 || request.columns > request.timeMs.length) {
		return invalid(
			`Sprite extraction failed: 'columns' (${request.columns}) must be an integer between 1 and the total frame count (${request.timeMs.length}).`,
		);
	}

	const rows = Math.ceil(request.timeMs.length / request.columns);
	const totalPixels = request.width * request.columns * request.height * rows;
	if (totalPixels > MAX_SPRITE_PIXELS) {
		return invalid(
			`Sprite extraction failed: total sprite resolution (${totalPixels} pixels) exceeds the maximum limit of ${MAX_SPRITE_PIXELS} pixels.`,
		);
	}

	return null;
}

/** Cron field ranges (minute, hour, day of month, month, day of week). */
const CRON_RANGES: ReadonlyArray<readonly [number, number]> = [
	[0, 59],
	[0, 23],
	[1, 31],
	[1, 12],
	[0, 6],
];
const CRON_NUMBER_PATTERN = /^\d+$/;
const CRON_FIELD_SEPARATOR = /\s+/;

function isCronFieldValid(field: string, min: number, max: number): boolean {
	for (const part of field.split(",")) {
		const [rangePart, stepPart, extraPart] = part.split("/");
		if (!rangePart || extraPart) return false;

		if (stepPart && (!CRON_NUMBER_PATTERN.test(stepPart) || Number(stepPart) < 1)) return false;

		if (rangePart === "*") continue;

		const range = rangePart.split("-");
		if (range.length > 2 || !range.every((value) => CRON_NUMBER_PATTERN.test(value))) return false;

		const start = Number(range[0]);
		const end = Number(range[1] ?? range[0]);
		if (start < min || end > max || start > end) return false;
	}

	return true;
}

/** The cron-expression check (five fields, each in range); `null` means the expression is valid. */
export function validateCronExpression(expression: string): PluginValidationMessage {
	const fields = expression.trim().split(CRON_FIELD_SEPARATOR);
	if (fields.length !== 5) return invalid(`Invalid cron expression: ${expression}`);

	for (const [index, field] of fields.entries()) {
		const range = CRON_RANGES[index];
		if (!(range && isCronFieldValid(field, range[0], range[1]))) return invalid(`Invalid cron expression: ${expression}`);
	}

	return null;
}
