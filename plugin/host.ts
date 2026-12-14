import type { ErrorCode } from "../common/errors";
import type { Logger } from "../common/logger";
import type { PluginMediaFile } from "../common/media";
import type { CreateMediaMarker, MediaMarker } from "../common/media-markers";
import type { MetadataItem } from "../common/metadata";
import type { MetadataProviderStatus } from "../common/metadata-providers";
import type { PlaybackArtifact, PlaybackArtifactWrite } from "../common/playback";
import type { PluginLifecycleState, PluginLoadPhase } from "../common/plugins";
import type { PluginAccess } from "./access";
import type { PluginAuthProviders } from "./auth-providers";
import type { ConfigDefinition, InferConfig, PluginConfig, PluginConfigShape } from "./config";
import { isConfigDefinition } from "./config";
import type { PluginEvents } from "./events";
import type { PluginHooks } from "./hooks";
import type { PluginFetch, PluginHttpRoute } from "./http";
import type { PluginEnqueueOptions, PluginJobDefinition, PluginJobHandle, PluginScheduledTaskDefinition } from "./jobs";
import type { PluginManifest } from "./manifest";
import type { ExtractedFrame, ExtractedSprite, FrameExtractionRequest, MediaAnalyzer, SpriteExtractionRequest } from "./media-analysis";
import type {
	PluginEpisodeMediaFile,
	PluginHistory,
	PluginMediaFileInfo,
	PluginMediaRevision,
	PluginMediaWrite,
	PluginMetadataWrite,
	PluginPlaybackAuthorization,
} from "./media-write";
import type { PluginNotificationChannels, PluginNotifications } from "./notifications";
import type { PluginOperations } from "./operations";
import type { PluginProfilePolicies } from "./profile-policies";
import type {
	MetadataAvailability,
	MetadataProvider,
	ProviderDiscoveryRequest,
	ProviderDiscoveryResult,
	ProviderMediaType,
	ProviderMetadataResult,
	ProviderResultGenre,
	ProviderSearchRequest,
	ProviderSearchResponse,
	ProviderSeasonResult,
} from "./providers";
import type { PluginRealtime } from "./realtime";
import type { PluginServices } from "./services";
import type { PluginStorage } from "./storage";
import type { SubtitleProvider } from "./subtitle-providers";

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
		list(options?: { limit?: number; offset?: number }): Promise<MetadataItem[]>;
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
		deleteByKind(mediaFileId: string, kind: string): Promise<number>;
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
	/** Interception of core act sites (metadata save, recognition, stream init, …) with mutable candidates. A separate surface from `operations` below: no operation covers any of these sites. */
	readonly hooks: PluginHooks;
	/** Typed before/around/after interception for the search and ranking operations (`search.query`, `recommendations.rank`, `trending.rank`). A separate surface from `hooks` above: those intercept core act sites with mutable candidates, these wrap the three search/rank operations. */
	readonly operations: PluginOperations;
	/**
	 * Always present; the `pluginService` capability is enforced per call by
	 * the host. Implementations are opaque in-process values from trusted
	 * plugin code, not a sandbox; see {@link PluginServices}.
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
	errorCode?: ErrorCode | undefined;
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
	errorCode?: ErrorCode;
	failurePhase?: PluginLoadPhase;
}

export type ProviderStatus = MetadataProviderStatus;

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
