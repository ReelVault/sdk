import type { PluginMediaFile } from "../common/media";
import type { MetadataItem } from "../common/metadata";

export interface PluginMediaFileRef {
	mediaFileId: string;
	filePath: string;
	fileName: string;
	durationSeconds: number;
	title?: string | undefined;
}

export interface PluginEpisodeMediaFile extends PluginMediaFileRef {
	episodeId: string;
	seasonId: string;
	episodeNumber: number;
}

export interface PluginMediaFileInfo extends PluginMediaFileRef {
	/** Catalog title id of the media file's owning movie or episode title. */
	metadataId: string;
	mediaType: "movie" | "episode";
	movieId?: string | null | undefined;
	episodeId?: string | null | undefined;
}

/** Source-revision fingerprint for freshness checks on derived data (analysis caches, thumbnails). */
export interface PluginMediaRevision {
	size: number | null;
	sourceMtimeMs: number | null;
	audioStreams: Array<{ index: number; channels: number | null; isDefault: boolean }>;
}

/** Context passed to a playback authorization hook before a session is allowed to continue. */
export interface PluginPlaybackAuthorizationContext {
	sessionId: string;
	mediaFileId: string;
	profileId: string;
	userId: string;
}

export interface PluginPlaybackAuthorizationResult {
	allowed: boolean;
	code?: string | undefined;
}

/**
 * Optional `playbackAuthorize` capability. A denial stops playback; `terminate`
 * ends an already running session. Both methods are time-boxed by the host.
 */
export interface PluginPlaybackAuthorization {
	authorize(context: PluginPlaybackAuthorizationContext): Promise<PluginPlaybackAuthorizationResult>;
	terminate(sessionId: string, reason?: string): Promise<boolean>;
}

/**
 * Allow-list of metadata fields a plugin may write. Ids, provider identities,
 * relations and locked-field flags are deliberately absent: the server rejects
 * every other key, including keys injected at runtime. `null` clears a nullable
 * field; an omitted key leaves that field unchanged.
 */
export interface PluginMetadataPatch {
	title?: string | undefined;
	originalTitle?: string | null | undefined;
	overview?: string | null | undefined;
	tagline?: string | null | undefined;
	releaseDate?: string | undefined;
	contentRating?: string | null | undefined;
}

export interface PluginUserRatingUpdate {
	metadataId: string;
	profileId: string;
	/**
	 * The rating bucket: 0 (disliked), 1 (liked) or 2 (loved); `null` clears
	 * the profile's rating.
	 */
	rating: number | null;
}

export interface PluginWatchedUpdate {
	metadataId: string;
	profileId: string;
	watched: boolean;
	/** ISO 8601 timestamp of the watch; omitted means the server's current time. */
	watchedAt?: string | undefined;
}

export interface PluginHistoryEntry {
	mediaFileId: string;
	metadataId: string;
	profileId: string;
	/** ISO 8601 timestamp of the watch. */
	watchedAt: string;
	/** Seconds watched in this viewing, when the host recorded a position. */
	position: number | null;
	/** Media file duration in seconds, when known. */
	duration: number | null;
	completed: boolean;
	episodeId?: string | null | undefined;
	seasonId?: string | null | undefined;
}

export interface PluginHistoryReadOptions {
	/** The profile whose history is read. The host must scope this to the acting user. */
	profileId?: string | undefined;
	limit?: number | undefined;
	offset?: number | undefined;
	/** ISO 8601 lower bound (inclusive) on `watchedAt`. */
	since?: string | undefined;
}

export interface PluginHistoryStatsOptions {
	/** The profile whose history is summarised. The host must scope this to the acting user. */
	profileId?: string | undefined;
}

export interface PluginHistoryStats {
	/** Total watched seconds across the profile's history. */
	totalWatchTime: number;
	completedCount: number;
	/** Most watched titles, capped by the host. */
	topMetadataIds: Array<{ metadataId: string; count: number }>;
	/** Most watched genres, capped by the host; empty when genres are unavailable. */
	topGenres: Array<{ genre: string; count: number }>;
}

/**
 * Optional capability `historyRead`; absent for plugins that do not declare it.
 *
 * History is per-profile and may contain sensitive viewing habits. The host must
 * scope every read to the acting profile/user — plugins run without a
 * request-bound identity, so the host cannot infer it from the call. Pass only
 * profile ids the caller is authorised to read.
 */
export interface PluginHistory {
	/** Newest-first, paged view of the profile's plays. The host caps `limit`. */
	read(options: PluginHistoryReadOptions): Promise<PluginHistoryEntry[]>;
	/** Bounded aggregates for the profile's plays. */
	stats(options?: PluginHistoryStatsOptions): Promise<PluginHistoryStats>;
}

/**
 * Optional capability `metadataWrite`; absent for plugins that do not declare it.
 *
 * Every call is audited with the calling plugin's id and validated again on the
 * server (field allow-list, rating range, profile ownership, tag-content rules).
 * A plugin cannot grant itself access to ids, relations or another profile's data.
 */
export interface PluginMetadataWrite {
	update(metadataId: string, patch: PluginMetadataPatch): Promise<MetadataItem>;
	setUserRating(update: PluginUserRatingUpdate): Promise<void>;
	/** Replaces the complete tag set for the title with the given tag names. */
	setTags(metadataId: string, tags: string[]): Promise<void>;
	setWatched(update: PluginWatchedUpdate): Promise<void>;
}

export interface PluginMediaDeleteOptions {
	/** Also remove the file from disk; defaults to false (library record only). */
	deleteFile?: boolean | undefined;
}

export interface PluginMediaDeleteResult {
	readonly success: true;
}

/**
 * Optional capability `mediaWrite`; absent for plugins that do not declare it.
 *
 * Every path is resolved and confined to a configured library root by the host:
 * absolute paths, `..` traversal and symlinks (including symlinked parent
 * directories) are refused. `rename` accepts a plain file name, never a path.
 * Writes are audited with the calling plugin's id and re-validated server-side.
 */
export interface PluginMediaWrite {
	move(mediaFileId: string, targetDirectory: string): Promise<PluginMediaFile>;
	rename(mediaFileId: string, fileName: string): Promise<PluginMediaFile>;
	delete(mediaFileId: string, options?: PluginMediaDeleteOptions): Promise<PluginMediaDeleteResult>;
}
