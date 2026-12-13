import type { Logger } from "../common/logger";
import type { CatalogMediaType, MediaItem, PluginMediaFile } from "../common/media";
import type { CreateMediaMarker, MediaMarker } from "../common/media-markers";
import type { MetadataItem } from "../common/metadata";
import type { PlaybackArtifact, PlaybackArtifactWrite } from "../common/playback";
import type { PluginLifecycleState, PluginLoadPhase } from "../common/plugins";
import type { TaskTrigger } from "../common/scheduled-tasks";
import type { PluginAccess } from "./access";
import type { ConfigDefinition, InferConfig, PluginConfig, PluginConfigShape } from "./config";
import { isConfigDefinition } from "./config";
import type { PluginEvents } from "./events";
import type { PluginHooks } from "./hooks";
import type { PluginHttpRoute } from "./http";
import type { PluginManifest } from "./manifest";
import type { PluginNotificationChannels, PluginNotifications } from "./notifications";
import type { PluginOperations } from "./operations";
import type { PluginProfilePolicies } from "./profile-policies";
import type { PluginRealtime } from "./realtime";
import type { PluginServices } from "./services";
import type { PluginStorage } from "./storage";

export interface ProviderSearchResult {
	externalId: string;
	title: string;
	originalTitle?: string | undefined;
	originalLanguage?: string | undefined;
	releaseDate: string;
	posterPath?: string | undefined;
	backdropPath?: string | undefined;
	overview?: string | undefined;
	popularity?: number | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
}

export type ProviderImageType = "poster" | "backdrop";

/**
 * Provider-namespaced external identifiers, e.g. `{ imdb: "tt0816692", tmdb: "157336", mal: "5114" }`.
 * Keys are provider ids / namespaces, values are that provider's id for the entity. This keeps the
 * server independent of any single metadata source (TMDB, IMDb, TVDB, AniList, MAL, …).
 */
export type ExternalIdentifiers = Readonly<Record<string, string>>;

export type ProviderMediaType = "movie" | "tv_show";

export interface ExternalIdentifierAwareProvider<TMetadata> {
	getDetailsByExternalIds(type: ProviderMediaType, identifiers: ExternalIdentifiers): Promise<TMetadata | null>;
}

export interface ProviderImageResult {
	url: string;
	type: ProviderImageType;
	width?: number | undefined;
	height?: number | undefined;
	language?: string | undefined;
	score?: number | undefined;
}

export type ProviderPersonGender = "male" | "female" | "other";

/**
 * A single external rating contributed by a metadata provider. Providers may
 * expose several sources at once (e.g. OMDb returns IMDb, Rotten Tomatoes and
 * Metacritic in one response). `source` is a stable machine id used for
 * de-duplication and merging across providers.
 */
export interface ProviderRating {
	source: string;
	label?: string | undefined;
	value: number;
	maxValue?: number | undefined;
	votes?: number | undefined;
	url?: string | undefined;
}

export interface ProviderResultCollection {
	id: string;
	name: string;
}

export interface ProviderResultCast {
	id: string;
	role: string;
	character: string;
	order: number;
	name: string;
	profilePath?: string | undefined;
	gender?: ProviderPersonGender | null | undefined;
	popularity?: number | undefined;
}

export interface ProviderResultCrew {
	id: string;
	job: string;
	department: string;
	name: string;
	profilePath?: string | undefined;
	gender?: ProviderPersonGender | null | undefined;
	popularity?: number | undefined;
}

export interface ProviderResultKeyword {
	id: string;
	name: string;
}

export interface ProviderResultGenre {
	id: string;
	name: string;
}

export interface ProviderResultProductionCompany {
	id: string;
	name: string;
}

/**
 * Curated discovery feed a provider may expose on top of search/details.
 * Categories map to the provider's own endpoints; providers that do not
 * support a category omit it (`discover` returns null / empty items).
 */
export type ProviderDiscoveryCategory = "trending" | "popular" | "upcoming" | "top_rated" | "now_playing" | "recommendations" | "similar";

export interface ProviderDiscoveryRequest {
	type: ProviderMediaType;
	category: ProviderDiscoveryCategory;
	/** 1-based page. Defaults to 1. */
	page?: number | undefined;
	/** Trending time window. Defaults to "week". */
	window?: "day" | "week" | undefined;
	/** Source title id required by `recommendations` / `similar`. */
	externalId?: string | undefined;
	/** Optional discover filter (provider-native genre id). */
	genreId?: string | undefined;
	/** Optional discover filter (release year). */
	year?: number | undefined;
	/** Optional ISO locale override for this request. */
	language?: string | undefined;
	/** Optional ISO region for release-date based feeds. */
	region?: string | undefined;
	/** Target a specific provider; ignored by provider implementations. */
	providerId?: string | undefined;
}

/** One page of a discovery feed, as returned by a metadata provider. */
export interface ProviderDiscoveryPage {
	items: ProviderSearchResult[];
	page: number;
	totalPages: number;
	totalResults: number;
}

/** Discovery page annotated with the provider that produced it. */
export interface ProviderDiscoveryResult extends ProviderDiscoveryPage {
	providerId: string;
}

export interface ProviderSearchRequest {
	type: ProviderMediaType;
	query: string;
	year?: number | undefined;
	/** Search a single provider instead of every enabled one. */
	providerId?: string | undefined;
}

/** Search results produced by one provider. */
export interface ProviderSearchResponse {
	providerId: string;
	results: ProviderSearchResult[];
}

/** Library availability of a title known to a metadata provider. */
export interface MetadataAvailability {
	externalId: string;
	metadataId: string;
	title: string;
	type: ProviderMediaType;
	/** True when the title has at least one playable media file. */
	hasFiles: boolean;
	fileCount: number;
}

export interface ProviderMetadataResult {
	externalId: string;
	title: string;
	originalTitle?: string | undefined;
	overview?: string | undefined;
	tagline?: string | undefined;
	releaseDate: string;
	status?: string | undefined;
	budget?: number | undefined;
	revenue?: number | undefined;
	popularity?: number | undefined;
	productionCompanies?: ProviderResultProductionCompany[] | undefined;
	genres?: ProviderResultGenre[] | undefined;
	/** Multiple external ratings; when absent the server derives one from `voteAverage`/`voteCount`. */
	ratings?: ProviderRating[] | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
	posterPath?: string | undefined;
	backdropPath?: string | undefined;
	logoPath?: string | undefined;
	cast?: ProviderResultCast[] | undefined;
	crew?: ProviderResultCrew[] | undefined;
	keywords?: ProviderResultKeyword[] | undefined;
	collection?: ProviderResultCollection[] | undefined;
	seasons?: ProviderSeasonResult[] | undefined;
	hasMissingTranslation?: boolean | undefined;
}

export interface ProviderSeasonResult {
	externalId: string;
	seasonNumber: string | number;
	/** Optional — when absent the frontend renders a localized "Season N" label. */
	name?: string | undefined;
	overview?: string | undefined;
	/** Declared episode count (TMDB details expose it without an episode list). */
	episodeCount?: number | undefined;
	airDate?: string | undefined;
	status?: string | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
	posterPath?: string | undefined;
	episodes?: ProviderEpisodeResult[] | undefined;
	hasMissingTranslation?: boolean | undefined;
}

export interface ProviderEpisodeResult {
	externalId: string;
	seasonNumber: string | number;
	episodeNumber: string | number;
	/** Absolute (anime-style) episode number, when the provider supplies one. */
	absoluteNumber?: string | number | undefined;
	/** Optional — when absent the frontend renders a localized "Episode N" label. */
	name?: string | undefined;
	overview?: string | undefined;
	airDate?: string | undefined;
	status?: string | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
	cast?: ProviderResultCast[] | undefined;
	thumbnailPath?: string | undefined;
	hasMissingTranslation?: boolean | undefined;
}

export interface ProviderPersonResult {
	externalId: string;
	name: string;
	biography?: string | undefined;
	birthday?: string | undefined;
	gender?: ProviderPersonGender | null | undefined;
	popularity?: number | undefined;
	profilePath?: string | undefined;
}

/**
 * Host-provided outbound HTTP. Signature-compatible with `fetch`, but the host
 * SSRF-guards every hop (protocol allowlist, private-address rejection,
 * redirect validation) — do not assume the global `fetch` extensions.
 */
export type PluginFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface MetadataProviderContext {
	logger: Logger;
	http: PluginFetch;
	config: Readonly<Record<string, unknown>>;
}

/**
 * Optional per-request hints the host derives from context (currently the
 * request language). Providers should prefer them over their own static
 * config; older plugins ignore the extra argument.
 */
export interface ProviderRequestHints {
	language?: string | undefined;
}

export interface MetadataProvider {
	readonly id: string;
	readonly name: string;
	readonly version: string;
	readonly supportedTypes?: CatalogMediaType[] | undefined;
	initialize(context: MetadataProviderContext): void | Promise<void>;
	dispose?(): void | Promise<void>;
	search(type: CatalogMediaType, query: string, year?: number, hints?: ProviderRequestHints): Promise<ProviderSearchResult[]>;
	getDetails(type: CatalogMediaType, externalId: string, hints?: ProviderRequestHints): Promise<ProviderMetadataResult | null>;
	getDetailsByExternalIds?(type: ProviderMediaType, identifiers: ExternalIdentifiers): Promise<ProviderMetadataResult | null>;
	getImages?(type: CatalogMediaType, externalId: string): Promise<ProviderImageResult[]>;
	getSeasonDetails(externalId: string, seasonNumber: number, hints?: ProviderRequestHints): Promise<ProviderSeasonResult | null>;
	getEpisodeDetails(
		externalId: string,
		seasonNumber: number,
		episodeNumber: number,
		hints?: ProviderRequestHints,
	): Promise<ProviderEpisodeResult | null>;
	getPersonDetails?(externalId: string, hints?: ProviderRequestHints): Promise<ProviderPersonResult | null>;
	/** Optional curated feeds (trending/popular/upcoming/recommendations…). */
	discover?(request: ProviderDiscoveryRequest): Promise<ProviderDiscoveryPage>;
	/** Optional genre catalogue used by discovery filtering. */
	getGenres?(type: ProviderMediaType): Promise<ProviderResultGenre[]>;
	test?(): Promise<boolean>;
}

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

export type BackoffType = "fixed" | "exponential";

export interface PluginJobContext<TData = unknown> {
	taskId: string;
	name: string;
	data: TData;
	attempt: number;
	signal: AbortSignal;
	logger: Logger;
	operationId?: string | undefined;
	updateProgress?: ((percent: number) => Promise<void>) | undefined;
}

export interface PluginJobOptions {
	attempts?: number | undefined;
	backoff?: { type: BackoffType; delayMs: number } | undefined;
	removeOnComplete?: boolean | number | undefined;
	removeOnFail?: boolean | number | undefined;
	concurrency?: number | undefined;
	timeoutMs?: number | undefined;
}

export interface PluginEnqueueOptions {
	operationId?: string | undefined;
	dedupeKey?: string | undefined;
	reference?: { type: string; id: string } | undefined;
	priority?: number | undefined;
	delayMs?: number | undefined;
	attempts?: number | undefined;
	backoff?: { type: BackoffType; delayMs: number } | undefined;
}

export interface PluginJobHandle {
	id: string;
	name: string;
	operationId?: string | undefined;
}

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

export interface PluginScheduledTaskDefinition {
	id: string;
	name: string;
	description: string;
	defaultTriggers?: TaskTrigger[] | undefined;
	run: () => Promise<string | undefined>;
}

export interface PluginJobDefinition<TData = unknown, TResult = unknown> {
	name: string;
	title?: string | undefined;
	description?: string | undefined;
	handler(job: PluginJobContext<TData>): Promise<TResult> | TResult;
	options?: PluginJobOptions | undefined;
	schedule?: { cron?: string; data?: TData; defaultTriggers?: TaskTrigger[] } | undefined;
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
	 * Server-defined scale (0–10 by default, or the deployment's configured
	 * like/dislike scale); `null` clears the profile's rating.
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

export interface PluginAuthInput {
	username: string;
	password: string;
}

export interface PluginAuthResult {
	/** Stable id in the provider's namespace; the server maps it to a ReelVault user. */
	externalId: string;
	username?: string | undefined;
	displayName?: string | undefined;
	/** Verified address, when the provider supplies one. */
	email?: string | undefined;
	/**
	 * True only when the provider has verified `email`. The host links this provider identity to an existing local
	 * account by e-mail only when this is true; otherwise the identity is never matched by address.
	 */
	emailVerified?: boolean | undefined;
}

/** One sign-in flow advertised by an auth provider. Ids are unique within a provider. */
export interface PluginAuthMethod {
	id: string;
	displayName: string;
	type: "password" | "redirect" | "device";
}

/**
 * Host-controlled input for an interactive flow. `state` is generated by the
 * host, is single-use and short-lived, and must be echoed by redirect providers.
 * `redirectUri` is same-origin with the login request (no caller-supplied off-site targets).
 */
export interface PluginAuthBeginInput {
	methodId: string;
	state: string;
	redirectUri: string;
}

export interface PluginAuthRedirectChallenge {
	type: "redirect";
	/** Absolute https URL the browser is sent to. */
	url: string;
	/** Must equal {@link PluginAuthBeginInput.state}; a mismatch fails closed. */
	state: string;
	/** Advisory seconds; the host clamps to its own short state TTL. */
	expiresIn?: number | undefined;
}

export interface PluginAuthDeviceChallenge {
	type: "device";
	deviceCode: string;
	/** Absolute https URL where the user enters the code. */
	verificationUrl: string;
	/** Seconds until the device code expires; the host clamps to its own ceiling. */
	expiresIn: number;
	userCode?: string | undefined;
	interval?: number | undefined;
}

export type PluginAuthBeginResult = PluginAuthRedirectChallenge | PluginAuthDeviceChallenge;

/** Outcome of a redirect/device attempt. The host supplies `state`, `code` or `deviceCode` from the stored challenge. */
export interface PluginAuthCompleteInput {
	methodId: string;
	state?: string | undefined;
	/** Authorization code echoed by the external provider in a redirect flow. */
	code?: string | undefined;
	deviceCode?: string | undefined;
	/** Opaque provider-specific values; bounded by the host and never logged. */
	params?: Readonly<Record<string, string>> | undefined;
}

/**
 * An identity proved by an interactive flow. Only the identity fields are read
 * by the host; unknown fields (including anything token-shaped) are discarded.
 */
export interface PluginAuthCompleteResult extends PluginAuthResult {
	/** Provider-issued claims, passed only to `mapClaims`; never logged or persisted verbatim. */
	claims?: Readonly<Record<string, unknown>> | undefined;
}

/** Host-approved claim mapping. Unknown keys and values are discarded; a missing role defaults to `user`. */
export interface PluginAuthClaims {
	/** `admin` elevates an existing ReelVault account; plugins can never demote one. */
	role?: "user" | "admin" | undefined;
	displayName?: string | undefined;
	/** Used to resolve the local account; it never rewrites the account's address. */
	email?: string | undefined;
	/** Audit-only: ReelVault has no group store. */
	groups?: string[] | undefined;
}

/**
 * An external authentication source contributed by a plugin. A provider must
 * implement either `authenticate` (password flow) or the `begin`/`complete`
 * pair (redirect/device flows); the host validates this at registration.
 *
 * Everything here is high-trust: registering requires the admin-consented
 * `authProvider` capability. A plugin only proves an external identity — it
 * never mints ReelVault tokens, writes auth tables or owns session policy.
 */
export interface PluginAuthProvider {
	readonly id: string;
	readonly displayName: string;
	/** Optional flow list. When absent the host derives it from the implemented flows. */
	getMethods?(): PluginAuthMethod[];
	/** Password flow. Return `null` for bad credentials; the raw password never leaves this call. */
	authenticate?(input: PluginAuthInput): Promise<PluginAuthResult | null>;
	/** Start a redirect/device flow with the host's single-use state. */
	begin?(input: PluginAuthBeginInput): Promise<PluginAuthBeginResult | null>;
	/** Finish a redirect/device flow by proving the external identity. */
	complete?(input: PluginAuthCompleteInput): Promise<PluginAuthCompleteResult | null>;
	/** Maps the proved identity to ReelVault claims; bounded and validated by the host. */
	mapClaims?(identity: PluginAuthCompleteResult): PluginAuthClaims | undefined;
}

export interface PluginAuthProviders {
	/**
	 * Optional capability `authProvider` — high trust, requires explicit admin
	 * consent (manifest `permissions`). On success the server resolves or maps an
	 * existing ReelVault user from the proved identity and issues the session
	 * itself. Plugins never mint tokens or write to the auth tables; a `mapClaims`
	 * result is host-validated, and `role: "admin"` is only possible because the
	 * admin already granted this capability.
	 */
	register(provider: PluginAuthProvider): Promise<void>;
}

export interface PluginHost<TConfig extends PluginConfig = PluginConfig> {
	readonly logger: Logger;
	readonly config: TConfig;
	readonly media: {
		get(mediaFileId: string): Promise<PluginMediaFile | null>;
		/** Technical fingerprint used for freshness checks (e.g. analysis caches keyed on source revision). */
		getRevision(mediaFileId: string): Promise<PluginMediaRevision | null>;
		listEpisodeFilesBySeason(): Promise<Map<string, PluginEpisodeMediaFile[]>>;
		/** Optional paging — without it the full library is returned (full table scan). */
		listAllMediaFiles(options?: { limit?: number; offset?: number }): Promise<PluginMediaFileInfo[]>;
		registerAnalyzer(analyzer: MediaAnalyzer): Promise<void>;
	};
	/** Optional capability `mediaWrite`; absent for plugins that do not declare it. */
	readonly mediaWrite?: PluginMediaWrite | undefined;
	readonly metadata: {
		get(metadataId: string): Promise<MetadataItem | null>;
		/** Bounded, offset-paged catalog titles. Without paging options the host applies a small default page. */
		list(options: { limit?: number; offset?: number }): Promise<MetadataItem[]>;
		/** Library title linked to a provider's external id, with file availability. */
		findByExternalId(providerId: string, externalId: string, type: ProviderMediaType): Promise<MetadataAvailability | null>;
		/** Batch form of {@link PluginHost.metadata.findByExternalId} (one lookup per id is a table scan). */
		findManyByExternalIds(providerId: string, externalIds: readonly string[], type: ProviderMediaType): Promise<MetadataAvailability[]>;
	};
	/** Optional capability `metadataWrite`; absent for plugins that do not declare it. */
	readonly metadataWrite?: PluginMetadataWrite | undefined;
	/** Optional capability `historyRead`; absent for plugins that do not declare it. */
	readonly history?: PluginHistory | undefined;
	readonly artifacts: {
		list(mediaFileId: string): Promise<PlaybackArtifact[]>;
		write(artifact: PlaybackArtifactWrite): Promise<PlaybackArtifact>;
		deleteByKind?(mediaFileId: string, kind: string): Promise<number>;
	};
	readonly ffmpeg: {
		extractFrame(request: FrameExtractionRequest): Promise<ExtractedFrame>;
		extractSprite(request: SpriteExtractionRequest): Promise<ExtractedSprite>;
		/**
		 * Generic ffmpeg run for analysis jobs (args are file-level, no shell).
		 * Network protocols are blocked and the output must land in server-managed
		 * temp directories. `captureStdout` returns raw stdout bytes (capped), for
		 * pipelines that emit machine-readable data (PCM, JSON) on stdout.
		 * `useHardwareDecode` injects the server-configured `-hwaccel` before each
		 * input (no-op when the server runs without hardware acceleration).
		 */
		runAnalyse(
			args: string[],
			options?: {
				timeoutMs?: number | undefined;
				captureStdout?: boolean | undefined;
				/** Cap for captured stdout bytes (default 64 MiB). */
				maxStdoutBytes?: number | undefined;
				useHardwareDecode?: boolean | undefined;
			},
		): Promise<{ exitCode: number; stderr: string; stdout?: Uint8Array }>;
	};
	readonly http: {
		/**
		 * Outbound HTTP (capability `httpFetch`). Signature-compatible with `fetch`;
		 * every hop is SSRF-guarded and destination hosts can be restricted
		 * server-side with the `plugins.http.allowedDomains` setting.
		 */
		readonly fetch: PluginFetch;
	};
	readonly providers: {
		register(provider: MetadataProvider): Promise<void>;
		/** Enabled metadata providers in configured priority order. */
		list(): Promise<ProviderStatus[]>;
		/** Title search across enabled providers. */
		search(request: ProviderSearchRequest): Promise<ProviderSearchResponse[]>;
		/** Detail lookup in a single provider's own id namespace. */
		getDetails(providerId: string, type: ProviderMediaType, externalId: string): Promise<ProviderMetadataResult | null>;
		/** Season (with episodes) lookup in a single provider's own id namespace. */
		getSeasonDetails(providerId: string, externalId: string, seasonNumber: number): Promise<ProviderSeasonResult | null>;
		/** Aggregated detail lookup resolving a title to the best matching provider. */
		resolveDetails(type: ProviderMediaType, title: string, year?: number): Promise<ProviderMetadataResult | null>;
		/** Curated feed from the highest-priority provider that supports it. */
		discover(request: ProviderDiscoveryRequest): Promise<ProviderDiscoveryResult | null>;
		/** Genre catalogue from a provider (defaults to the highest-priority one that exposes it). */
		getGenres(type: ProviderMediaType, providerId?: string): Promise<ProviderResultGenre[]>;
	};
	/** Optional capability `authProvider`; requires explicit administrator consent. */
	readonly authProviders?: PluginAuthProviders | undefined;
	readonly subtitles: {
		register(provider: SubtitleProvider): Promise<void>;
	};
	readonly jobs: {
		register<TData = unknown, TResult = unknown>(definition: PluginJobDefinition<TData, TResult>): Promise<void>;
		enqueue(name: string, data: unknown, options?: PluginEnqueueOptions): Promise<PluginJobHandle>;
		enqueueMany(
			name: string,
			items: Array<{ data: unknown; options?: PluginEnqueueOptions }>,
			commonOptions?: { operationId?: string; reference?: { type: string; id: string } },
		): Promise<PluginJobHandle[]>;
	};
	readonly tasks: {
		register(task: PluginScheduledTaskDefinition): Promise<void>;
	};
	/** Registers inbound HTTP routes exposed by the plugin. Outbound requests use the fetch client in provider contexts. */
	readonly routes: {
		register(route: PluginHttpRoute): Promise<void>;
	};
	readonly access: PluginAccess;
	/** Optional capability `playbackAuthorize`; absent for plugins that do not declare it. */
	readonly playback?: PluginPlaybackAuthorization | undefined;
	readonly notifications: PluginNotifications;
	/** Register an external delivery channel — requires the "notificationChannel" capability. */
	readonly notificationChannels: PluginNotificationChannels;
	readonly realtime: PluginRealtime;
	readonly storage: PluginStorage;
	readonly markers: {
		list(mediaFileId: string): Promise<MediaMarker[]>;
		set(mediaFileId: string, markers: readonly CreateMediaMarker[]): Promise<MediaMarker[]>;
		clear(mediaFileId: string): Promise<void>;
	};
	readonly events: PluginEvents;
	/** Capability `profilePolicy`: plugin-defined rules in the administrator's profile policies. */
	readonly profilePolicies: PluginProfilePolicies;
	readonly hooks: PluginHooks;
	/** Typed before/around/after interception. `hooks.*` remains as a compatibility alias. */
	readonly operations: PluginOperations;
	/**
	 * Optional capability `pluginService`. Implementations are opaque in-process
	 * values from trusted plugin code, not a sandbox; see {@link PluginServices}.
	 */
	readonly services: PluginServices;
}

export interface ReelVaultPlugin<TConfig extends PluginConfig = PluginConfig> {
	setup(host: PluginHost<TConfig>): void | Promise<void>;
	onEnable?(): void | Promise<void>;
	onDisable?(): void | Promise<void>;
	onUnload?(): void | Promise<void>;
}

/** A plugin that also carries its declarative config definition. */
export type ConfiguredReelVaultPlugin<TConfig extends PluginConfig = PluginConfig> = ReelVaultPlugin<TConfig> & {
	readonly config: ConfigDefinition;
};

export interface PluginModule {
	default: ReelVaultPlugin;
}

// Plugin lifecycle naming lives in the shared contract (`common/plugins`) —
// re-exported here so the plugin surface keeps a single source of truth.
export type { PluginLifecycleState, PluginLoadPhase } from "../common/plugins";

export type { SubtitleProviderStatus } from "../common/subtitles";

export interface PluginRuntime {
	manifest: PluginManifest;
	plugin?: ReelVaultPlugin | undefined;
	/** Parsed configuration schema carried by the plugin module, when declared. */
	configDefinition?: ConfigDefinition | undefined;
	state: PluginLifecycleState;
	providerIds: string[];
	subtitleProviderIds: string[];
	analyzerIds: string[];
	jobNames: string[];
	error?: string | undefined;
	errorCode?: string | undefined;
	failurePhase?: PluginLoadPhase | undefined;
}

export interface PluginStatus {
	id: string;
	name: string;
	version: string;
	description?: string;
	state: PluginLifecycleState;
	providers: number;
	subtitleProviders: number;
	jobs: number;
	error?: string;
	errorCode?: string;
	failurePhase?: PluginLoadPhase;
}

export interface ProviderStatus {
	id: string;
	name: string;
	version: string;
	pluginId: string;
}

export function definePlugin<TFields extends PluginConfigShape>(
	config: ConfigDefinition<TFields>,
	plugin: ReelVaultPlugin<InferConfig<TFields>>,
): ConfiguredReelVaultPlugin<InferConfig<TFields>>;

export function definePlugin(plugin: ReelVaultPlugin): ReelVaultPlugin;

export function definePlugin(
	configOrPlugin: ConfigDefinition | ReelVaultPlugin,
	plugin?: ReelVaultPlugin,
): ConfiguredReelVaultPlugin | ReelVaultPlugin {
	if (isConfigDefinition(configOrPlugin)) {
		if (!plugin) throw new Error("definePlugin(config, plugin) requires both arguments");

		return { ...plugin, config: configOrPlugin };
	}

	return configOrPlugin;
}
