import type { ExtractedFrame, ExtractedSprite, FrameExtractionRequest, SpriteExtractionRequest } from "../../plugin/media-analysis";
import { validateFrameExtractionRequest, validateSpriteExtractionRequest } from "../../plugin/validation";
import { fail } from "../errors";
import type { PluginTestHostFfmpegAnalyseResult } from "../types";

export interface FfmpegAnalyseResult {
	exitCode: number;
	stderr: string;
	stdout?: Uint8Array;
}

function invalidRequest(message: string): never {
	return fail("validation", "plugin.ffmpeg.invalid_request", message);
}

/** The frame-extraction checks the production capability runs before ffmpeg; an invalid request is refused, never stubbed. */
export function assertFrameExtractionRequest(request: FrameExtractionRequest): void {
	const message = validateFrameExtractionRequest(request);
	if (message !== null) invalidRequest(message);
}

/** The sprite-extraction checks the production capability runs before ffmpeg; an invalid request is refused, never stubbed. */
export function assertSpriteExtractionRequest(request: SpriteExtractionRequest): void {
	const message = validateSpriteExtractionRequest(request);
	if (message !== null) invalidRequest(message);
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
