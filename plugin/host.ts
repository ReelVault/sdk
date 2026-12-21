import type { ErrorCode } from "../common/errors";
import type { Logger } from "../common/logger";
import type { PluginMediaFile } from "../common/media";
import type { CreateMediaMarker, MediaMarker } from "../common/media-markers";
import type { MetadataItem } from "../common/metadata";
import type { MetadataProviderStatus } from "../common/metadata-providers";
import type { PlaybackArtifact, PlaybackArtifactWrite } from "../common/playback";
import type { PluginManifestApiVersion } from "../common/plugin-runtime-limits";
import type { PluginLifecycleState, PluginLoadPhase, PluginRuntimeMode } from "../common/plugins";
import type { PluginAccess } from "./access";
import type { PluginAuthProviders } from "./auth-providers";
import type { ConfigDefinition, ConfigField, InferConfig, PluginConfig, PluginConfigShape } from "./config";
import { isConfigDefinition } from "./config";
import type { PluginEvents } from "./events";
import type { PluginHooks } from "./hooks";
import type { PluginFetch, PluginHttpRoute } from "./http";
import type {
	PluginEnqueueOptions,
	PluginJobBatchItem,
	PluginJobBatchOptions,
	PluginJobDefinition,
	PluginJobHandle,
	PluginJobRegistration,
	PluginScheduledTaskDefinition,
} from "./jobs";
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
import type { PluginCapabilityName } from "./vocabulary";

/**
 * Host surface present for every plugin, regardless of the capabilities its
 * manifest declares. The capability-gated slots live on {@link PluginHost},
 * which narrows each slot to required when the manifest declares it.
 */
export interface PluginHostBase<TConfig extends PluginConfig = PluginConfig> {
	/**
	 * Manifest contract version the plugin was written against: the loaded
	 * manifest's `apiVersion`, with an omitted one resolving to the first
	 * version. It describes the plugin's contract, not the server build.
	 */
	readonly apiVersion: PluginManifestApiVersion;
	/**
	 * The capabilities the server supports for this plugin: the manifest's
	 * declared capabilities, which the server validates against the capability
	 * vocabulary it supports. This is the feature set, not a grant - a declared
	 * capability can still be refused on its slot with
	 * `plugin.capability_not_granted` when an administrator has not granted it.
	 */
	readonly capabilities: readonly PluginCapabilityName[];
	readonly logger: Logger;
	readonly config: TConfig;
	readonly media: {
		get(mediaFileId: string): Promise<PluginMediaFile | null>;
		/** Technical fingerprint used for freshness checks (e.g. analysis caches keyed on source revision). */
		getRevision(mediaFileId: string): Promise<PluginMediaRevision | null>;
		listEpisodeFilesBySeason(): Promise<Map<string, PluginEpisodeMediaFile[]>>;
		/** Optional paging — without it one bounded page of up to 10,000 files is returned; `limit` clamps to 1..10,000 and `offset` to 0 or more. */
		listAllMediaFiles(options?: { limit?: number; offset?: number }): Promise<PluginMediaFileInfo[]>;
		registerAnalyzer(analyzer: MediaAnalyzer): Promise<void>;
	};
	readonly metadata: {
		get(metadataId: string): Promise<MetadataItem | null>;
		/** Bounded, offset-paged catalog titles. Without paging options the host applies a default page of 50; `limit` clamps to 1..200 and `offset` to 0 or more. */
		list(options?: { limit?: number; offset?: number }): Promise<MetadataItem[]>;
		/** Library title linked to a provider's external id, with file availability. */
		findByExternalId(providerId: string, externalId: string, type: ProviderMediaType): Promise<MetadataAvailability | null>;
		/** Batch form of {@link PluginHost.metadata.findByExternalId} (one lookup per id is a table scan). */
		findManyByExternalIds(providerId: string, externalIds: readonly string[], type: ProviderMediaType): Promise<MetadataAvailability[]>;
	};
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
				/** Cap for captured stdout bytes (server default 10 MiB; an explicit positive finite value overrides it). */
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
	readonly subtitles: {
		register(provider: SubtitleProvider): Promise<void>;
	};
	readonly jobs: {
		/** Registers a job and returns its server-owned identity and enqueue helpers. */
		register<TData = unknown, TResult = unknown>(definition: PluginJobDefinition<TData, TResult>): Promise<PluginJobRegistration<TData>>;
		/** Legacy name-based enqueue for jobs registered with `name`. */
		enqueue(name: string, data: unknown, options?: PluginEnqueueOptions): Promise<PluginJobHandle>;
		/** Legacy name-based batch enqueue for jobs registered with `name`. */
		enqueueMany(name: string, items: readonly PluginJobBatchItem[], commonOptions?: PluginJobBatchOptions): Promise<PluginJobHandle[]>;
	};
	readonly tasks: {
		/** @deprecated Use `host.jobs.register` with `triggers`; legacy 1.6/1.7 adapter. */
		register(task: PluginScheduledTaskDefinition): Promise<void>;
	};
	/** Registers inbound HTTP routes exposed by the plugin. Outbound requests use the fetch client in provider contexts. */
	readonly routes: {
		register(route: PluginHttpRoute): Promise<void>;
	};
	readonly access: PluginAccess;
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

/**
 * True only when `TCapabilities` is a concrete tuple that names
 * `TCapability`. A broad capability array (whose `length` is `number`, as a
 * plain {@link PluginManifest} carries) proves nothing is declared, so every
 * gated slot stays optional — the pre-generic `PluginHost` behaviour.
 */
type DeclaresCapability<
	TCapabilities extends readonly PluginCapabilityName[],
	TCapability extends PluginCapabilityName,
> = number extends TCapabilities["length"] ? false : TCapability extends TCapabilities[number] ? true : false;

/** Capability `mediaWrite`; required when the manifest declares it, absent otherwise. */
type MediaWriteSlot<TCapabilities extends readonly PluginCapabilityName[]> =
	DeclaresCapability<TCapabilities, "mediaWrite"> extends true
		? { readonly mediaWrite: PluginMediaWrite }
		: { readonly mediaWrite?: PluginMediaWrite | undefined };

/** Capability `metadataWrite`; required when the manifest declares it, absent otherwise. */
type MetadataWriteSlot<TCapabilities extends readonly PluginCapabilityName[]> =
	DeclaresCapability<TCapabilities, "metadataWrite"> extends true
		? { readonly metadataWrite: PluginMetadataWrite }
		: { readonly metadataWrite?: PluginMetadataWrite | undefined };

/** Capability `historyRead`; required when the manifest declares it, absent otherwise. */
type HistorySlot<TCapabilities extends readonly PluginCapabilityName[]> =
	DeclaresCapability<TCapabilities, "historyRead"> extends true
		? { readonly history: PluginHistory }
		: { readonly history?: PluginHistory | undefined };

/** Capability `authProvider`; required when the manifest declares it (it also requires explicit administrator consent), absent otherwise. */
type AuthProvidersSlot<TCapabilities extends readonly PluginCapabilityName[]> =
	DeclaresCapability<TCapabilities, "authProvider"> extends true
		? { readonly authProviders: PluginAuthProviders }
		: { readonly authProviders?: PluginAuthProviders | undefined };

/** Capability `playbackAuthorize`; required when the manifest declares it, absent otherwise. */
type PlaybackSlot<TCapabilities extends readonly PluginCapabilityName[]> =
	DeclaresCapability<TCapabilities, "playbackAuthorize"> extends true
		? { readonly playback: PluginPlaybackAuthorization }
		: { readonly playback?: PluginPlaybackAuthorization | undefined };

/**
 * The plugin host. `TCapabilities` names the capabilities the manifest
 * declares (as a tuple, e.g. `PluginHost<MyConfig, ["mediaWrite"]>`): a
 * declared capability's slot is required, so `host.mediaWrite` needs no
 * optional chaining or assertion. With no tuple — the default — every gated
 * slot stays optional, exactly as before this generic existed.
 */
export type PluginHost<
	TConfig extends PluginConfig = PluginConfig,
	TCapabilities extends readonly PluginCapabilityName[] = [],
> = PluginHostBase<TConfig> &
	MediaWriteSlot<TCapabilities> &
	MetadataWriteSlot<TCapabilities> &
	HistorySlot<TCapabilities> &
	AuthProvidersSlot<TCapabilities> &
	PlaybackSlot<TCapabilities>;

/**
 * The plugin host for a manifest type: capabilities are derived from the
 * manifest's own `capabilities` list, so a capability the manifest declares
 * is non-optional on the host. A plain {@link PluginManifest} (a broad
 * capability array) proves nothing and keeps every gated slot optional.
 */
export type PluginHostForManifest<
	TConfig extends PluginConfig = PluginConfig,
	TManifest extends { readonly capabilities: readonly PluginCapabilityName[] } = PluginManifest,
> = PluginHost<TConfig, TManifest["capabilities"]>;

export interface ReelVaultPlugin<TConfig extends PluginConfig = PluginConfig, TCapabilities extends readonly PluginCapabilityName[] = []> {
	setup(host: PluginHost<TConfig, TCapabilities>): void | Promise<void>;
	onEnable?(): void | Promise<void>;
	onDisable?(): void | Promise<void>;
	onUnload?(): void | Promise<void>;
}

/**
 * A plugin that also carries its declarative config definition. `TFields` is
 * the definition's field shape, so `plugin.config.parse(...)` returns the
 * inferred config type; it defaults to the broad shape for plugins that
 * genuinely accept arbitrary records.
 */
export type ConfiguredReelVaultPlugin<
	TConfig extends PluginConfig = PluginConfig,
	TCapabilities extends readonly PluginCapabilityName[] = [],
	TFields extends { readonly [K in keyof TFields]: ConfigField } = PluginConfigShape,
> = ReelVaultPlugin<TConfig, TCapabilities> & {
	readonly config: ConfigDefinition<TFields>;
};

export interface PluginModule {
	default: ReelVaultPlugin;
}

// Plugin lifecycle naming lives in the shared contract (`common/plugins`) —
// re-exported here so the plugin surface keeps a single source of truth.
export type { PluginLifecycleState, PluginLoadPhase, PluginRuntimeMode } from "../common/plugins";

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
	/** Registered worker names, including scheduled tasks. */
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
	/** Registered worker jobs, including scheduled tasks. */
	jobs: number;
	/** How the plugin's code is hosted (in the server process or a Worker), once its runtime began. */
	runtimeMode?: PluginRuntimeMode;
	error?: string;
	errorCode?: ErrorCode;
	failurePhase?: PluginLoadPhase;
}

export type ProviderStatus = MetadataProviderStatus;

export function definePlugin<
	TFields extends { readonly [K in keyof TFields]: ConfigField },
	TCapabilities extends readonly PluginCapabilityName[] = [],
>(
	config: ConfigDefinition<TFields>,
	plugin: ReelVaultPlugin<InferConfig<TFields>, TCapabilities>,
): ConfiguredReelVaultPlugin<InferConfig<TFields>, TCapabilities, TFields>;

export function definePlugin<TConfig extends PluginConfig = PluginConfig, TCapabilities extends readonly PluginCapabilityName[] = []>(
	plugin: ReelVaultPlugin<TConfig, TCapabilities>,
): ReelVaultPlugin<TConfig, TCapabilities>;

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
