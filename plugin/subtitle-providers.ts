import type { Logger } from "../common/logger";
import type { MediaItem } from "../common/media";
import type { PluginFetch } from "./http";

export interface SubtitleProviderContext {
	logger: Logger;
	http: PluginFetch;
	config: Readonly<Record<string, unknown>>;
}

export interface SubtitleSearchRequest {
	media: MediaItem;
	languages?: string[] | undefined;
}

export interface SubtitleSearchResult {
	id: string;
	language: string;
	label?: string | undefined;
	format: string;
	isForced?: boolean | undefined;
	isHearingImpaired?: boolean | undefined;
}

export interface SubtitleDownload {
	id: string;
	language: string;
	label?: string | undefined;
	format: string;
	content: Blob | Uint8Array;
	isForced?: boolean | undefined;
	isHearingImpaired?: boolean | undefined;
}

export interface SubtitleProvider {
	readonly id: string;
	readonly name: string;
	readonly version: string;
	initialize(context: SubtitleProviderContext): void | Promise<void>;
	dispose?(): void | Promise<void>;
	search(request: SubtitleSearchRequest): Promise<SubtitleSearchResult[]>;
	download(subtitleId: string): Promise<SubtitleDownload | null>;
}
