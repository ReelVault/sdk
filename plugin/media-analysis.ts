import type { Logger } from "../common/logger";
import type { PluginMediaFile } from "../common/media";

export interface MediaAnalysis {
	source?: string | null | undefined;
	edition?: string | null | undefined;
	qualityTag?: string | null | undefined;
}

export interface MediaAnalyzerContext {
	media: PluginMediaFile;
	logger: Logger;
}

export interface MediaAnalyzer {
	readonly id: string;
	readonly name: string;
	readonly version: string;
	analyze(context: MediaAnalyzerContext): MediaAnalysis | Promise<MediaAnalysis | undefined> | undefined;
	/** Optional cleanup, invoked when the owning plugin is reloaded or unloaded. */
	dispose?(): void | Promise<void>;
}

export type FrameImageFormat = "webp" | "jpeg";

export interface FrameExtractionRequest {
	mediaFileId: string;
	timeMs: number;
	width?: number | undefined;
	format?: FrameImageFormat | undefined;
}

export interface ExtractedFrame {
	content: Blob | Uint8Array;
	contentType: "image/webp" | "image/jpeg";
}

export interface SpriteExtractionRequest {
	mediaFileId: string;
	timeMs: number[];
	width: number;
	height: number;
	columns: number;
	format?: FrameImageFormat | undefined;
}

export interface ExtractedSprite extends ExtractedFrame {
	frameWidth: number;
	frameHeight: number;
	columns: number;
	rows: number;
}
