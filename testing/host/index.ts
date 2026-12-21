import { AsyncLocalStorage } from "node:async_hooks";

import type { ErrorCode } from "../../common/errors";
import type { Logger, LogLevel, LogMeta } from "../../common/logger";
import type { PluginMediaFile } from "../../common/media";
import type { CreateMediaMarker, MediaMarker } from "../../common/media-markers";
import type { MetadataCandidate, MetadataItem } from "../../common/metadata";
import type { PlaybackArtifact, PlaybackArtifactWrite } from "../../common/playback";
import {
	PLUGIN_ACCESS_POLICY_TIMEOUT_MS as ACCESS_POLICY_TIMEOUT_MS,
	PLUGIN_EVENT_CONCURRENCY as EVENT_CONCURRENCY,
	PLUGIN_EVENT_HANDLER_TIMEOUT_MS as EVENT_HANDLER_TIMEOUT_MS,
	PLUGIN_HOOK_TIMEOUT_MS as HOOK_TIMEOUT_MS,
	PLUGIN_MANIFEST_API_VERSIONS,
	PLUGIN_MAX_STORAGE_KEYS as MAX_STORAGE_KEYS,
	PLUGIN_ROUTE_TIMEOUT_MS as ROUTE_TIMEOUT_MS,
	type PluginManifestApiVersion,
	pluginManifestVersionRequiresPermissionCoverage,
} from "../../common/plugin-runtime-limits";
import type { EffectiveProfilePolicy } from "../../common/profile-policy.types";
import type { PluginAccessContext, PluginAccessDenial, PluginAccessPolicy } from "../../plugin/access";
import type { PluginConfig } from "../../plugin/config";
import type { PluginEventHandler, PluginEventInput, PluginEventName } from "../../plugin/events";
import type {
	ArtifactCreationCandidate,
	BeforeArtifactCreateHook,
	BeforeDownloadQueueHook,
	BeforeLibraryCreateHook,
	BeforeMediaRecognitionHook,
	BeforeMetadataSaveHook,
	BeforeNotificationCreateHook,
	BeforeProfileCreateHook,
	BeforeSeekHook,
	BeforeSettingsUpdateHook,
	BeforeStreamInitHook,
	BeforeUserCreateHook,
	BeforeUserRegisterHook,
	DownloadQueueCandidate,
	LibraryCreationCandidate,
	MediaRecognitionCandidate,
	NotificationCreationCandidate,
	ProfileCreationCandidate,
	SeekCandidate,
	SettingsUpdateCandidate,
	StreamInitCandidate,
	UserCreationCandidate,
	UserDeletionCandidate,
	UserLoginCandidate,
	UserRegistrationCandidate,
} from "../../plugin/hooks";
import type { PluginHttpMethod, PluginHttpRoute } from "../../plugin/http";
import type {
	OutgoingNotification,
	PluginAdminNotification,
	PluginNotification,
	PluginNotificationChannel,
} from "../../plugin/notifications";
import type { PluginOperationId, PluginOperationInput, PluginOperationOutput, PluginOperations } from "../../plugin/operations";
import type { PluginPolicyRuleInput, PluginProfilePolicies } from "../../plugin/profile-policies";
import type { PluginServices } from "../../plugin/services";
import type { PluginBlob, PluginBlobMetadata, PluginBlobWriteOptions } from "../../plugin/storage";
import type {
	ExtractedFrame,
	ExtractedSprite,
	FrameExtractionRequest,
	MediaAnalyzer,
	MetadataAvailability,
	MetadataProvider,
	PluginAuthProvider,
	PluginAuthProviders,
	PluginEnqueueOptions,
	PluginEpisodeMediaFile,
	PluginHistory,
	PluginHistoryEntry,
	PluginHost,
	PluginJobBatchItem,
	PluginJobBatchOptions,
	PluginJobDefinition,
	PluginJobHandle,
	PluginJobRegistration,
	PluginMediaFileInfo,
	PluginMediaRevision,
	PluginMediaWrite,
	PluginMetadataWrite,
	PluginPlaybackAuthorization,
	PluginScheduledTaskDefinition,
	ProviderDiscoveryRequest,
	ProviderDiscoveryResult,
	ProviderMediaType,
	ProviderMetadataResult,
	ProviderResultGenre,
	ProviderSearchRequest,
	ProviderSearchResponse,
	ProviderSeasonResult,
	ProviderStatus,
	SpriteExtractionRequest,
	SubtitleProvider,
} from "../../plugin/types";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import { PLUGIN_CAPABILITIES } from "../../plugin/vocabulary";
import { fail } from "../errors";
import { asPromise, TEST_PLUGIN_ID, timeoutFromConfig } from "../helpers";
import { TestServiceRegistry } from "../service-registry";
import type {
	EnqueuedPluginJob,
	PluginOperationRegistration,
	PluginRealtimeCapture,
	PluginRoomCapture,
	PluginTestHostAdminProfileRestrictedResolver,
	PluginTestHostFfmpegAnalyseResult,
	PluginTestHostHttpCapture,
	PluginTestHostHttpResponder,
	PluginTestHostJobOptions,
	PluginTestHostJobRetryOptions,
	PluginTestHostJobRetryResult,
	PluginTestHostLogEntry,
	PluginTestHostManifestOptions,
	PluginTestHostOptions,
	PluginTestHostRequestContext,
	PluginTestHostRouteRequest,
	PluginTestHostRouteResponse,
} from "../types";
import { checkPluginAccess } from "./access";
import { deleteArtifactsByKind, writeArtifact } from "./artifacts";
import {
	callRoute as callRouteDriver,
	normalizePluginHeaders,
	resolveRoute,
	runJob as runJobDriver,
	runTask as runTaskDriver,
	toPluginHttpUser,
} from "./driver";
import { emitPluginEvent, type ErasedEventHandler } from "./events";
import {
	assertFrameExtractionRequest,
	assertSpriteExtractionRequest,
	copyExtractedFrame,
	copyExtractedSprite,
	toFfmpegAnalyseResult,
} from "./ffmpeg";
import { createHooksCapability, type Hook, runPluginHook } from "./hooks";
import {
	enqueueJob,
	enqueueManyJobs,
	jobWorkerId,
	normalizeBackoff,
	normalizeRetryAttempts,
	normalizeRunAttempt,
	type PluginJobRegistryState,
	registerJob,
	registerScheduledTask,
	releaseActiveDedupeJob,
	retryDelayMs,
} from "./jobs";
import { clearMarkers, listMarkers, setMarkers } from "./markers";
import { type OperationHandlerTables, registerOperationHandler, runOperation as runOperationDriver } from "./operations";
import { createRealtimeCapability, type TestRoomEntry } from "./realtime";
import {
	createAdminNotification,
	createPluginNotification,
	defineProfilePolicyRule,
	discoverMetadataProviders,
	fetchHttp,
	findManyMetadataAvailability,
	findMetadataAvailability,
	getMediaFile,
	getMediaRevision,
	getMetadataItem,
	getMetadataProviderDetails,
	getMetadataProviderGenres,
	getMetadataProviderSeasonDetails,
	isDeclaredHttpHostAllowed,
	listAllMediaFiles,
	listEpisodeFilesBySeason,
	listMetadataItems,
	listMetadataProviders,
	type NotificationCreateContext,
	readProfilePolicies,
	registerAccessPolicy,
	registerEventHandler,
	registerMediaAnalyzer,
	registerMetadataProvider,
	registerNotificationChannel,
	registerRoute,
	registerSubtitleProvider,
	resolveMetadataProviderDetails,
	searchMetadataProviders,
} from "./registries";
import {
	assertStorageKey,
	putBlob,
	readLiveBlob,
	readStoredValue,
	setStoredValue,
	type StorageQuotaContext,
	type StoredBlob,
} from "./storage";
import { wireCapabilities } from "./wiring";

/** Default `runJob` budget, mirroring the production worker-pool default. */
const JOB_TIMEOUT_MS = 5 * 60_000;
/** HTTP requests allowed per fixed one-minute window when neither options nor the manifest set a quota, matching production. */
const DEFAULT_HTTP_REQUESTS_PER_MINUTE = 60;

function resolveHttpRequestsPerMinute(requestsPerMinute: number | undefined): number {
	if (typeof requestsPerMinute !== "number" || !Number.isFinite(requestsPerMinute) || requestsPerMinute < 0) {
		return DEFAULT_HTTP_REQUESTS_PER_MINUTE;
	}

	return Math.floor(requestsPerMinute);
}

/**
 * The one lock key every blob operation queues on. Production keys its blob
 * queue by plugin id and a test host is a single plugin, so one key covers
 * them all; the colon keeps it outside the storage key grammar, so it can
 * never collide with a plugin's key-value key.
 */
const BLOB_OPERATION_LOCK_KEY = `plugin.blobs:${TEST_PLUGIN_ID}`;

/** Registration credentials the production hook never sees, mirroring the server's withheld set. */
const WITHHELD_REGISTRATION_HEADERS: ReadonlySet<string> = new Set(["cookie", "authorization"]);

export class PluginTestHost<Config extends PluginConfig = PluginConfig> implements PluginHost<Config> {
	/** Every `host.logger` call (including hook failures the host isolates), in order. */
	readonly logs: PluginTestHostLogEntry[] = [];
	/** Manifest contract version from the host options or manifest, or the first (oldest) known version. */
	get apiVersion(): PluginManifestApiVersion {
		return this.resolvedApiVersion;
	}
	/** Declared capabilities, or every capability when the host runs permissively (none declared anywhere). */
	get capabilities(): readonly PluginCapabilityName[] {
		return this.reportedCapabilities;
	}
	readonly logger: Logger = createTestLogger(this.logs);
	/** Exactly the plugin configuration from `options.config` (`{}` when omitted); host options never land here. */
	readonly config: Config;
	/** Every `host.http.fetch` call, recorded before a programmed responder answers it. */
	readonly httpRequests: PluginTestHostHttpCapture[] = [];
	readonly http = {
		fetch: (input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
			fetchHttp(
				(capability, work) => this.gated(capability, work),
				{
					captures: this.httpRequests,
					responders: this.httpFetchResponders,
					assertRequestAllowed: (capture) => this.assertHttpRequestAllowed(capture),
				},
				input,
				init,
			),
	};
	readonly registeredProviders: MetadataProvider[] = [];
	readonly registeredSubtitleProviders: SubtitleProvider[] = [];
	readonly registeredMediaAnalyzers: MediaAnalyzer[] = [];
	readonly registeredJobs: PluginJobDefinition[] = [];
	readonly registeredTasks: PluginScheduledTaskDefinition[] = [];
	private readonly jobRegistry: PluginJobRegistryState = {
		jobs: this.registeredJobs,
		tasks: this.registeredTasks,
		jobCount: 0,
		taskCount: 0,
		usedTriggerIds: new Set<string>(),
		activeDedupeJobs: new Map(),
	};
	readonly registeredRoutes: PluginHttpRoute[] = [];
	readonly registeredAccessPolicies: PluginAccessPolicy[] = [];
	readonly registeredOperations: PluginOperationRegistration[] = [];
	readonly operations: PluginOperations = {
		before: (id, handler) =>
			registerOperationHandler(this.operationTables, this.registeredOperations, (capability) => this.useCapability(capability), id, {
				phase: "before",
				handler,
			}),
		around: (id, handler) =>
			registerOperationHandler(this.operationTables, this.registeredOperations, (capability) => this.useCapability(capability), id, {
				phase: "around",
				handler,
			}),
		after: (id, handler) =>
			registerOperationHandler(this.operationTables, this.registeredOperations, (capability) => this.useCapability(capability), id, {
				phase: "after",
				handler,
			}),
	};
	readonly services: PluginServices = new TestServiceRegistry(() => this.useCapability("pluginService"));
	readonly createdNotifications: PluginNotification[] = [];
	readonly createdAdminNotifications: PluginAdminNotification[] = [];
	readonly enqueuedJobs: EnqueuedPluginJob[] = [];
	readonly jobProgress: Array<{ name: string; taskId: string; percent: number }> = [];
	readonly registeredAuthProviders: PluginAuthProvider[] = [];
	readonly playbackAuthorizations: Array<{ sessionId: string; allowed: boolean }> = [];
	readonly playbackTerminations: Array<{ sessionId: string; reason?: string | undefined }> = [];
	readonly realtimeBroadcasts: PluginRealtimeCapture[] = [];
	readonly realtimeToUsers: PluginRealtimeCapture[] = [];
	readonly realtimeToProfiles: PluginRealtimeCapture[] = [];
	readonly realtimeToSessions: PluginRealtimeCapture[] = [];
	readonly realtimeRoomSends: PluginRoomCapture[] = [];
	readonly realtimeRoomClosures: Array<{ roomId: string; reason?: string | undefined }> = [];
	mediaWrite?: PluginMediaWrite | undefined;
	metadataWrite?: PluginMetadataWrite | undefined;
	history?: PluginHistory | undefined;
	authProviders?: PluginAuthProviders | undefined;
	playback?: PluginPlaybackAuthorization | undefined;
	private readonly mediaFiles = new Map<string, PluginMediaFile>();
	private readonly mediaRevisions = new Map<string, PluginMediaRevision | null>();
	private readonly seededMediaFiles: PluginMediaFileInfo[] = [];
	private seededEpisodeFiles = new Map<string, PluginEpisodeMediaFile[]>();
	private ffmpegAnalyseResult: PluginTestHostFfmpegAnalyseResult | null = null;
	private ffmpegFrameResult: ExtractedFrame | null = null;
	private ffmpegSpriteResult: ExtractedSprite | null = null;
	private readonly metadataItems = new Map<string, MetadataItem>();
	private readonly historyEntries: PluginHistoryEntry[] = [];
	private requestContext: PluginTestHostRequestContext | undefined;
	private readonly storedValues = new Map<string, string>();
	private readonly storageLocks = new Map<string, Promise<unknown>>();
	/** The token of the task currently running under each key's lock. */
	private readonly activeStorageLocks = new Map<string, symbol>();
	/** Storage lock tokens held by the running async context, so a re-entrant write is refused instead of deadlocking. */
	readonly #heldStorageLocks = new AsyncLocalStorage<ReadonlyMap<string, symbol>>();
	private readonly storedBlobs = new Map<string, StoredBlob>();
	private readonly storedArtifacts = new Map<string, PlaybackArtifact[]>();
	private readonly artifactContents = new Map<string, Uint8Array>();
	private readonly storedMarkers = new Map<string, MediaMarker[]>();
	private readonly testRooms = new Map<string, TestRoomEntry>();
	/** Presence has no sockets in the test host; tests seed it explicitly. */
	private readonly onlineRoomUsers = new Set<string>();

	private readonly operationTables: OperationHandlerTables = {};
	private readonly eventHandlers = new Map<PluginEventName, Set<ErasedEventHandler>>();
	private readonly beforeArtifactCreateHooks = new Set<BeforeArtifactCreateHook>();
	private readonly beforeMediaRecognitionHooks = new Set<BeforeMediaRecognitionHook>();
	private readonly beforeMetadataSaveHooks = new Set<BeforeMetadataSaveHook>();
	private readonly beforeUserRegisterHooks = new Set<BeforeUserRegisterHook>();
	private readonly beforeUserLoginHooks = new Set<Hook<UserLoginCandidate>>();
	private readonly beforeUserCreateHooks = new Set<BeforeUserCreateHook>();
	private readonly beforeUserDeleteHooks = new Set<Hook<UserDeletionCandidate>>();
	private readonly beforeProfileCreateHooks = new Set<BeforeProfileCreateHook>();
	private readonly beforeStreamInitHooks = new Set<BeforeStreamInitHook>();
	private readonly beforeSeekHooks = new Set<BeforeSeekHook>();
	private readonly beforeDownloadQueueHooks = new Set<BeforeDownloadQueueHook>();
	private readonly beforeNotificationCreateHooks = new Set<BeforeNotificationCreateHook>();
	private readonly beforeLibraryCreateHooks = new Set<BeforeLibraryCreateHook>();
	private readonly beforeSettingsUpdateHooks = new Set<BeforeSettingsUpdateHook>();
	private readonly hookTimeoutMs: number;
	private readonly accessPolicyTimeoutMs: number;
	private readonly eventHandlerTimeoutMs: number;
	private readonly declaredCapabilities: ReadonlySet<PluginCapabilityName> | null;
	/** Backs the `apiVersion` accessor: fixed at construction, so a later assignment cannot desync the report from the grant rules resolved from it. */
	private readonly resolvedApiVersion: PluginManifestApiVersion;
	/** Backs the `capabilities` accessor: frozen, so the reported feature set cannot be widened by mutating the returned array. */
	private readonly reportedCapabilities: readonly PluginCapabilityName[];
	/** Granted capabilities when grant enforcement is on and not legacy; `null` reads as every declared capability usable. */
	private readonly grantedCapabilities: ReadonlySet<PluginCapabilityName> | null;
	private readonly legacyGrant: boolean;
	/** Declared outbound hosts when enforced (`[]` grants none); `undefined` leaves fetches unrestricted, like a legacy v1 manifest. */
	private readonly httpHosts: readonly string[] | undefined;
	private readonly httpRequestsPerMinute: number;
	private httpQuotaWindowStart: number | undefined;
	private httpQuotaCount = 0;
	private disposed = false;
	private readonly detachedPromises = new Set<Promise<unknown>>();
	private readonly now: () => number;
	private readonly notificationsPerDay: number;
	private readonly jobTimeoutMs: number;
	private readonly routeTimeoutMs: number;
	private readonly isAdminProfileRestricted: PluginTestHostAdminProfileRestrictedResolver | undefined;
	private readonly httpFetchResponders: readonly PluginTestHostHttpResponder[];
	private readonly storageQuotaBytes: number | undefined;
	private notificationQuotaDay = "";
	private notificationCountToday = 0;
	private jobRunCount = 0;
	/** Depth of `runJobWithRetries` loops: a job between attempts is still pending in production, so its dedupeKey stays held until the loop ends. */
	private jobRetryDepth = 0;

	/**
	 * Dispatches to the providers registered through `register` — each is
	 * initialized at registration with this host's logger, its programmable
	 * `http.fetch` and the plugin's config, as production initializes them; a
	 * provider whose initialization fails is not registered. With no provider
	 * registered, searches and genres answer `[]` and detail or discovery
	 * lookups answer `null` instead of inventing results. `resolveDetails` is
	 * a deliberate simplification: production aggregates confident candidates
	 * across providers and ranks them, while here the first search hit whose
	 * details load wins.
	 */
	readonly providers = {
		register: (provider: MetadataProvider): Promise<void> =>
			registerMetadataProvider(this.registeredProviders, (capability) => this.useCapability(capability), provider, {
				logger: this.logger,
				http: this.http.fetch,
				config: this.config,
			}),
		list: (): Promise<ProviderStatus[]> =>
			listMetadataProviders(this.registeredProviders, (capability, work) => this.gated(capability, work)),
		search: (request: ProviderSearchRequest): Promise<ProviderSearchResponse[]> =>
			searchMetadataProviders(this.registeredProviders, (capability, work) => this.gated(capability, work), this.logger, request),
		getDetails: (providerId: string, type: ProviderMediaType, externalId: string): Promise<ProviderMetadataResult | null> =>
			getMetadataProviderDetails(
				this.registeredProviders,
				(capability, work) => this.gated(capability, work),
				this.logger,
				providerId,
				type,
				externalId,
			),
		getSeasonDetails: (providerId: string, externalId: string, seasonNumber: number): Promise<ProviderSeasonResult | null> =>
			getMetadataProviderSeasonDetails(
				this.registeredProviders,
				(capability, work) => this.gated(capability, work),
				this.logger,
				providerId,
				externalId,
				seasonNumber,
			),
		resolveDetails: (type: ProviderMediaType, title: string, year?: number): Promise<ProviderMetadataResult | null> =>
			resolveMetadataProviderDetails(
				this.registeredProviders,
				(capability, work) => this.gated(capability, work),
				this.logger,
				type,
				title,
				year,
			),
		discover: (request: ProviderDiscoveryRequest): Promise<ProviderDiscoveryResult | null> =>
			discoverMetadataProviders(this.registeredProviders, (capability, work) => this.gated(capability, work), this.logger, request),
		getGenres: (type: ProviderMediaType, providerId?: string): Promise<ProviderResultGenre[]> =>
			getMetadataProviderGenres(
				this.registeredProviders,
				(capability, work) => this.gated(capability, work),
				this.logger,
				type,
				providerId,
			),
	};

	readonly subtitles = {
		register: (provider: SubtitleProvider): Promise<void> =>
			registerSubtitleProvider(this.registeredSubtitleProviders, (capability) => this.useCapability(capability), provider, {
				logger: this.logger,
				http: this.http.fetch,
				config: this.config,
			}),
	};

	readonly media = {
		get: (mediaFileId: string): Promise<PluginMediaFile | null> =>
			getMediaFile(this.mediaFiles, (capability, work) => this.gated(capability, work), mediaFileId),
		getRevision: (mediaFileId: string): Promise<PluginMediaRevision | null> =>
			getMediaRevision(this.mediaRevisions, (capability, work) => this.gated(capability, work), mediaFileId),
		listEpisodeFilesBySeason: (): Promise<Map<string, PluginEpisodeMediaFile[]>> =>
			listEpisodeFilesBySeason(this.seededEpisodeFiles, (capability, work) => this.gated(capability, work)),
		listAllMediaFiles: (options?: { limit?: number; offset?: number }): Promise<PluginMediaFileInfo[]> =>
			listAllMediaFiles(this.seededMediaFiles, (capability, work) => this.gated(capability, work), options),
		registerAnalyzer: (analyzer: MediaAnalyzer): Promise<void> =>
			registerMediaAnalyzer(this.registeredMediaAnalyzers, (capability) => this.useCapability(capability), analyzer),
	};

	readonly metadata = {
		get: (metadataId: string): Promise<MetadataItem | null> =>
			getMetadataItem(this.metadataItems, (capability, work) => this.gated(capability, work), metadataId),
		list: (options?: { limit?: number; offset?: number }): Promise<MetadataItem[]> =>
			listMetadataItems(this.metadataItems, (capability, work) => this.gated(capability, work), options ?? {}),
		findByExternalId: (providerId: string, externalId: string, type: ProviderMediaType): Promise<MetadataAvailability | null> =>
			this.gated("metadataRead", () => findMetadataAvailability(this.metadataItems, this.mediaFiles, providerId, externalId, type)),
		findManyByExternalIds: (providerId: string, externalIds: readonly string[], type: ProviderMediaType): Promise<MetadataAvailability[]> =>
			findManyMetadataAvailability(
				this.metadataItems,
				this.mediaFiles,
				(capability, work) => this.gated(capability, work),
				providerId,
				externalIds,
				type,
			),
	};

	readonly artifacts = {
		list: (mediaFileId: string): Promise<PlaybackArtifact[]> =>
			this.gated("artifactsRead", () => structuredClone(this.storedArtifacts.get(mediaFileId) ?? [])),
		write: async (artifact: PlaybackArtifactWrite): Promise<PlaybackArtifact> => {
			this.useCapability("artifactsWrite");

			return await writeArtifact(
				{
					storedArtifacts: this.storedArtifacts,
					artifactContents: this.artifactContents,
					runBeforeArtifactCreate: (candidate) => this.runBeforeArtifactCreate(candidate),
					assertKnownMediaFile: (mediaFileId, code) => this.assertKnownMediaFile(mediaFileId, code),
					emitArtifactCreated: (stored) => {
						this.trackDetached(
							this.emit("artifact.created", {
								mediaFileId: stored.mediaFileId,
								artifactId: stored.id,
								artifactType: stored.kind,
							}),
						);
					},
				},
				artifact,
			);
		},
		deleteByKind: (mediaFileId: string, kind: string): Promise<number> =>
			this.gated("artifactsWrite", () => deleteArtifactsByKind(this.storedArtifacts, this.artifactContents, mediaFileId, kind)),
	};

	readonly ffmpeg = {
		runAnalyse: (): Promise<{ exitCode: number; stderr: string; stdout?: Uint8Array }> =>
			this.gated("ffmpegRun", () => toFfmpegAnalyseResult(this.ffmpegAnalyseResult)),

		extractFrame: (request: FrameExtractionRequest): Promise<ExtractedFrame> =>
			this.gated("ffmpegRun", () => {
				assertFrameExtractionRequest(request);
				if (this.ffmpegFrameResult) return copyExtractedFrame(this.ffmpegFrameResult);

				return {
					content: new Uint8Array([0]),
					contentType: request.format === "jpeg" ? "image/jpeg" : "image/webp",
				};
			}),
		extractSprite: (request: SpriteExtractionRequest): Promise<ExtractedSprite> =>
			this.gated("ffmpegRun", () => {
				assertSpriteExtractionRequest(request);
				if (this.ffmpegSpriteResult) return copyExtractedSprite(this.ffmpegSpriteResult);

				return {
					content: new Uint8Array([0]),
					contentType: request.format === "jpeg" ? "image/jpeg" : "image/webp",
					frameWidth: request.width,
					frameHeight: request.height,
					columns: request.columns,
					rows: Math.ceil(request.timeMs.length / request.columns),
				};
			}),
	};

	readonly jobs = {
		register: <TData = unknown, TResult = unknown>(
			definition: PluginJobDefinition<TData, TResult>,
		): Promise<PluginJobRegistration<TData>> =>
			registerJob(this.jobRegistry, this.enqueuedJobs, (capability) => this.useCapability(capability), definition),
		enqueue: (name: string, data: unknown, options?: PluginEnqueueOptions): Promise<PluginJobHandle> =>
			enqueueJob(
				this.jobRegistry,
				this.enqueuedJobs,
				this.registeredJobs,
				(capability) => this.useCapability(capability),
				name,
				data,
				options,
			),
		enqueueMany: (name: string, items: readonly PluginJobBatchItem[], commonOptions?: PluginJobBatchOptions): Promise<PluginJobHandle[]> =>
			enqueueManyJobs(
				this.jobRegistry,
				this.enqueuedJobs,
				this.registeredJobs,
				(capability) => this.useCapability(capability),
				name,
				items,
				commonOptions,
			),
	};

	readonly tasks = {
		register: (task: PluginScheduledTaskDefinition): Promise<void> =>
			registerScheduledTask(this.jobRegistry, (capability) => this.useCapability(capability), task),
	};

	readonly routes = {
		register: (route: PluginHttpRoute): Promise<void> =>
			registerRoute(this.registeredRoutes, (capability) => this.useCapability(capability), route),
	};

	readonly access = {
		register: (policy: PluginAccessPolicy): void =>
			registerAccessPolicy(this.registeredAccessPolicies, (capability) => this.useCapability(capability), policy),
	};

	/**
	 * Captures notifications after the production gates: reserved types are
	 * refused, `beforeNotificationCreate` hooks run (a muted or changed
	 * candidate is what gets captured), and stored notifications count
	 * against the daily quota. Profile ownership is not checked — the test
	 * host seeds no users or profiles, so there is nothing to check against.
	 */
	readonly notifications = {
		create: (notification: PluginNotification): Promise<void> =>
			createPluginNotification(
				this.createdNotifications,
				(capability) => this.useCapability(capability),
				this.notificationCreateContext(),
				notification,
			),
		createForAdmins: (notification: PluginAdminNotification): Promise<void> =>
			createAdminNotification(
				this.createdAdminNotifications,
				(capability) => this.useCapability(capability),
				this.notificationCreateContext(),
				notification,
			),
	};

	/** Channels registered through `host.notificationChannels` during tests. */
	readonly registeredChannels: PluginNotificationChannel[] = [];

	readonly notificationChannels = {
		register: (channel: PluginNotificationChannel): void =>
			registerNotificationChannel(this.registeredChannels, (capability) => this.useCapability(capability), channel),
	};

	/**
	 * Deliver an outgoing notification to every registered test channel. As in
	 * production, each channel is attempted independently with its own copy of
	 * the notification, so one channel's failure or mutation never reaches the
	 * others; unlike production dispatch, the first failure (in registration
	 * order) is rethrown after every channel has been attempted, so a broken
	 * channel stays visible to the test.
	 */
	async deliverToChannels(notification: OutgoingNotification): Promise<void> {
		this.assertNotDisposed("notificationChannel");

		const results = await Promise.allSettled(
			this.registeredChannels.map(async (channel) => channel.deliver(structuredClone(notification))),
		);
		const failure = results.find((result) => result.status === "rejected");
		if (failure) throw failure.reason;
	}

	/** Test driver: seeds the `online` flag reported by `room.members()`. */
	setRoomMemberOnline(userId: string, online: boolean): void {
		if (online) this.onlineRoomUsers.add(userId);
		else this.onlineRoomUsers.delete(userId);
	}

	readonly realtime = createRealtimeCapability({
		useCapability: (capability) => this.useCapability(capability),
		broadcasts: this.realtimeBroadcasts,
		toUsers: this.realtimeToUsers,
		toProfiles: this.realtimeToProfiles,
		toSessions: this.realtimeToSessions,
		roomSends: this.realtimeRoomSends,
		roomClosures: this.realtimeRoomClosures,
		rooms: this.testRooms,
		onlineUsers: this.onlineRoomUsers,
		now: () => this.now(),
	});

	readonly storage = {
		get: (key: string): Promise<unknown> =>
			this.gated("storage", () => {
				assertStorageKey(key);

				return readStoredValue(this.storedValues, key);
			}),
		set: async (key: string, value: unknown): Promise<void> => {
			await this.gated("storage", () =>
				this.runExclusive(key, () => {
					setStoredValue(this.storedValues, key, value, this.storageQuotaContext());
				}),
			);
		},
		update: (key: string, updater: (current: unknown) => unknown): Promise<unknown> =>
			this.gated("storage", () =>
				this.runExclusive(key, async () => {
					assertStorageKey(key);
					const next = await updater(readStoredValue(this.storedValues, key));
					setStoredValue(this.storedValues, key, next, this.storageQuotaContext());

					return next;
				}),
			),
		delete: async (key: string): Promise<void> => {
			await this.gated("storage", () =>
				this.runExclusive(key, () => {
					assertStorageKey(key);
					this.storedValues.delete(key);
				}),
			);
		},
		list: (prefix?: string): Promise<string[]> =>
			this.gated("storage", () =>
				[...this.storedValues.keys()]
					.filter((key) => !prefix || key.startsWith(prefix))
					.toSorted()
					.slice(0, MAX_STORAGE_KEYS),
			),
		putBlob: async (key: string, content: Blob | Uint8Array, options: PluginBlobWriteOptions): Promise<PluginBlobMetadata> => {
			this.useCapability("storage");

			return await this.runExclusive(BLOB_OPERATION_LOCK_KEY, () =>
				putBlob(this.storedBlobs, key, content, options, () => this.now(), this.storageQuotaContext()),
			);
		},
		getBlob: async (key: string): Promise<PluginBlob | undefined> => {
			this.useCapability("storage");

			return await this.runExclusive(BLOB_OPERATION_LOCK_KEY, () => {
				assertStorageKey(key);

				return readLiveBlob(this.storedBlobs, key, () => this.now());
			});
		},
		deleteBlob: async (key: string): Promise<void> => {
			this.useCapability("storage");

			await this.runExclusive(BLOB_OPERATION_LOCK_KEY, () => {
				assertStorageKey(key);
				this.storedBlobs.delete(key);
			});
		},
	};

	readonly markers = {
		list: (mediaFileId: string): Promise<MediaMarker[]> => this.gated("markers", () => listMarkers(this.storedMarkers, mediaFileId)),
		set: (mediaFileId: string, markers: readonly CreateMediaMarker[]): Promise<MediaMarker[]> =>
			this.gated("markers", () =>
				setMarkers(
					this.storedMarkers,
					(id, code) => this.assertKnownMediaFile(id, code),
					(id, markerCount) => this.trackDetached(this.emit("media.markers.updated", { mediaFileId: id, markerCount })),
					mediaFileId,
					markers,
				),
			),
		clear: (mediaFileId: string): Promise<void> =>
			this.gated("markers", () => {
				clearMarkers(
					this.storedMarkers,
					(id, markerCount) => this.trackDetached(this.emit("media.markers.updated", { mediaFileId: id, markerCount })),
					mediaFileId,
				);
			}),
	};

	readonly definedPolicyRules: PluginPolicyRuleInput[] = [];
	/**
	 * Stored rule values `getForProfile` layers over the core and defined-plugin
	 * defaults, keyed by profile id; a profile with no entry reads the defaults.
	 * A seeded key no core or defined rule owns is dropped from the result (as
	 * production's resolve emits defined rules only) but kept in this map, so
	 * defining the rule later revives its seeded value.
	 */
	readonly profilePolicyRules = new Map<string, EffectiveProfilePolicy["rules"]>();
	/**
	 * Simulated policy identity per profile, keyed by profile id: seed an entry
	 * to report that profile as running under a named policy; without one,
	 * `getForProfile` reports the unrestricted `id`/`name` pair (`null`/`null`).
	 */
	readonly profilePolicyIdentities = new Map<string, { id: string; name: string }>();

	readonly profilePolicies: PluginProfilePolicies = {
		defineRule: (rule) => defineProfilePolicyRule(this.definedPolicyRules, (capability) => this.useCapability(capability), rule),
		getForProfile: (profileId) =>
			readProfilePolicies(
				this.profilePolicyRules,
				this.profilePolicyIdentities,
				this.definedPolicyRules,
				(capability, work) => this.gated(capability, work),
				profileId,
				() => this.requestContext,
			),
	};

	readonly events = {
		on: <TEvent extends PluginEventName>(event: TEvent, handler: PluginEventHandler<TEvent>): void =>
			registerEventHandler(this.eventHandlers, (capability) => this.useCapability(capability), event, handler),
	};

	readonly hooks = createHooksCapability({
		useCapability: (capability) => this.useCapability(capability),
		beforeArtifactCreateHooks: this.beforeArtifactCreateHooks,
		beforeMediaRecognitionHooks: this.beforeMediaRecognitionHooks,
		beforeMetadataSaveHooks: this.beforeMetadataSaveHooks,
		beforeUserRegisterHooks: this.beforeUserRegisterHooks,
		beforeUserLoginHooks: this.beforeUserLoginHooks,
		beforeUserCreateHooks: this.beforeUserCreateHooks,
		beforeUserDeleteHooks: this.beforeUserDeleteHooks,
		beforeProfileCreateHooks: this.beforeProfileCreateHooks,
		beforeStreamInitHooks: this.beforeStreamInitHooks,
		beforeSeekHooks: this.beforeSeekHooks,
		beforeDownloadQueueHooks: this.beforeDownloadQueueHooks,
		beforeNotificationCreateHooks: this.beforeNotificationCreateHooks,
		beforeLibraryCreateHooks: this.beforeLibraryCreateHooks,
		beforeSettingsUpdateHooks: this.beforeSettingsUpdateHooks,
	});

	constructor(options: PluginTestHostOptions<Config> = {}) {
		const manifest = options.manifest;
		const limits = options.limits;
		// Canonical nested options win over the deprecated flat aliases, which
		// win over manifest-derived values; an explicit empty declared set is
		// a value, not an absence, so `??` (not `||`) resolves these.
		const declaredCapabilities = options.capabilities?.declared ?? options.declaredCapabilities ?? manifest?.capabilities;

		const config: unknown = options.config ?? {};
		if (!this.isPluginConfig(config)) throw new Error("Plugin configuration must be an object");
		this.config = config;
		this.hookTimeoutMs = timeoutFromConfig(limits?.hookTimeoutMs ?? options.hookTimeoutMs, HOOK_TIMEOUT_MS);
		this.accessPolicyTimeoutMs = timeoutFromConfig(
			limits?.accessPolicyTimeoutMs ?? options.accessPolicyTimeoutMs,
			ACCESS_POLICY_TIMEOUT_MS,
		);
		this.eventHandlerTimeoutMs = timeoutFromConfig(
			limits?.eventHandlerTimeoutMs ?? options.eventHandlerTimeoutMs,
			EVENT_HANDLER_TIMEOUT_MS,
		);
		this.declaredCapabilities = declaredCapabilities === undefined ? null : new Set(declaredCapabilities);
		// Grant simulation, server-shaped but opt-in (see PluginTestHostOptions.capabilities):
		// an explicit granted/legacyGrant always turns enforcement on; a manifest whose
		// resolved version explicitly requires permission coverage grants nothing by
		// default; every other shape (v1 or omitted manifest version, no manifest)
		// keeps the legacy auto-grant, so existing declared-only tests keep working
		// unchanged.
		const explicitManifestVersion = options.apiVersion ?? manifest?.apiVersion;
		const requiresPermissionCoverage = pluginManifestVersionRequiresPermissionCoverage(explicitManifestVersion);
		const grantOption = options.capabilities;
		if (grantOption?.legacyGrant === true) {
			this.legacyGrant = true;
			this.grantedCapabilities = null;
		} else if (grantOption?.granted !== undefined || grantOption?.legacyGrant !== undefined) {
			this.legacyGrant = false;
			this.grantedCapabilities = new Set(grantOption.granted ?? []);
		} else if (manifest !== undefined && requiresPermissionCoverage) {
			this.legacyGrant = false;
			this.grantedCapabilities = new Set();
		} else {
			this.legacyGrant = true;
			this.grantedCapabilities = null;
		}
		// Declared hosts: an explicit list (including []) wins, then the manifest's,
		// then a permission-coverage manifest's empty grant; anything else stays
		// unrestricted.
		const httpHosts = options.http?.hosts ?? manifest?.hosts ?? (manifest !== undefined && requiresPermissionCoverage ? [] : undefined);
		this.httpHosts = httpHosts === undefined ? undefined : [...httpHosts];
		this.httpRequestsPerMinute = resolveHttpRequestsPerMinute(options.http?.requestsPerMinute ?? manifest?.quotas?.httpRequestsPerMinute);
		// An omitted manifest `apiVersion` resolves to the first version, as the
		// server host reports it; only an explicit version reports later ones.
		this.resolvedApiVersion = options.apiVersion ?? manifest?.apiVersion ?? PLUGIN_MANIFEST_API_VERSIONS[0] ?? 1;
		this.reportedCapabilities = Object.freeze(declaredCapabilities === undefined ? [...PLUGIN_CAPABILITIES] : [...declaredCapabilities]);
		this.now = typeof options.now === "function" ? options.now : Date.now;
		this.isAdminProfileRestricted = options.isAdminProfileRestricted;
		const notificationsPerDay = limits?.notificationsPerDay ?? options.notificationsPerDay;
		this.notificationsPerDay =
			typeof notificationsPerDay === "number" && Number.isFinite(notificationsPerDay) && notificationsPerDay >= 0
				? Math.floor(notificationsPerDay)
				: 100;
		this.jobTimeoutMs = timeoutFromConfig(limits?.jobTimeoutMs ?? options.jobTimeoutMs, JOB_TIMEOUT_MS);
		this.routeTimeoutMs = timeoutFromConfig(limits?.routeTimeoutMs ?? options.routeTimeoutMs, ROUTE_TIMEOUT_MS);
		const httpFetchResponders: unknown = options.http?.responders ?? options.httpFetchResponders;
		this.httpFetchResponders = Array.isArray(httpFetchResponders)
			? httpFetchResponders.filter((responder): responder is PluginTestHostHttpResponder => typeof responder === "function")
			: [];
		const storageQuotaBytes = limits?.storageQuotaBytes ?? options.storageQuotaBytes ?? manifest?.quotas?.storageBytes;
		this.storageQuotaBytes =
			typeof storageQuotaBytes === "number" && Number.isFinite(storageQuotaBytes) && storageQuotaBytes >= 0
				? Math.floor(storageQuotaBytes)
				: undefined;
		wireCapabilities(this, {
			gated: (capability, work) => this.gated(capability, work),
			historyEntries: this.historyEntries,
			requestContext: () => this.requestContext,
			// Sequential-only: the suspension swaps one shared field, so two
			// authorize calls overlapping in time would restore each other's
			// context. Production isolates concurrent requests with
			// AsyncLocalStorage; a test must await each authorize call before
			// starting the next rather than running them concurrently.
			runWithoutRequestContext: async (work) => {
				const previous = this.requestContext;
				this.requestContext = undefined;
				try {
					return await work();
				} finally {
					this.requestContext = previous;
				}
			},
			metadataItems: this.metadataItems,
			playbackOptions: options.playback,
			accessPolicyTimeoutMs: this.accessPolicyTimeoutMs,
		});
	}

	/**
	 * Test driver: resolves one registered route, validates the request and runs
	 * its handler. The simulated request context is bound for the handler (and
	 * restored afterwards), so `history` and `profilePolicies` inside a handler
	 * see the caller the way production's request context scopes them.
	 */
	async callRoute(method: PluginHttpMethod, path: string, request: PluginTestHostRouteRequest = {}): Promise<PluginTestHostRouteResponse> {
		const resolved = resolveRoute(this.registeredRoutes, method, path);
		this.assertNotDisposed(resolved?.route.access === "public" ? "httpPublicRoute" : "httpRoute");
		const previous = this.requestContext;
		if (resolved?.route.access === "public") {
			this.requestContext = { user: { id: "", role: "public" }, isPublic: true };
		} else if (request.user) {
			this.requestContext = { user: toPluginHttpUser(request.user, false), profileId: request.user.profileId, isPublic: false };
		} else {
			this.requestContext = { user: { id: "", role: "public" }, isPublic: false };
		}
		try {
			return await callRouteDriver(this.registeredRoutes, method, path, request, this.routeTimeoutMs, this.isAdminProfileRestricted);
		} finally {
			this.requestContext = previous;
		}
	}

	/**
	 * Test driver: runs a registered job handler once with a production-shaped context.
	 * Settling (success, failure or timeout) releases the dedupeKey of the matching
	 * enqueued job, like the server's active window ends; inside `runJobWithRetries`
	 * the release waits for the loop's final attempt.
	 */
	async runJob(name: string, data: unknown, options?: PluginTestHostJobOptions): Promise<unknown> {
		this.assertNotDisposed("jobs");

		try {
			return await runJobDriver(
				this.registeredJobs,
				this.logger,
				() => `test-job-${++this.jobRunCount}`,
				(entry) => this.jobProgress.push(entry),
				name,
				data,
				options,
				this.jobTimeoutMs,
			);
		} finally {
			if (this.jobRetryDepth === 0) {
				releaseActiveDedupeJob(this.jobRegistry, this.registeredJobs, name, data, options?.operationId);
			}
		}
	}

	/**
	 * Test driver: runs a job through its retry budget without sleeping — each
	 * failure immediately runs the next attempt, and the delay the worker would
	 * have waited (the server's fixed/exponential formula) is recorded in the
	 * result instead of being waited out. The budget and backoff come from the
	 * job definition's options, overridden by `options`; a final failure is
	 * returned as `error`, not thrown, so the run stays assertable.
	 */
	async runJobWithRetries(name: string, data: unknown, options: PluginTestHostJobRetryOptions = {}): Promise<PluginTestHostJobRetryResult> {
		this.assertNotDisposed("jobs");
		const job = this.registeredJobs.find(
			(candidate) => candidate.name === name || (candidate.name !== undefined && jobWorkerId(candidate.name) === name),
		);
		const totalAttempts = normalizeRetryAttempts(options.attempts ?? job?.options?.attempts);
		const backoff = normalizeBackoff(options.backoff ?? job?.options?.backoff);
		const startAttempt = Math.min(totalAttempts, normalizeRunAttempt(options.attempt));
		const attemptsRun: number[] = [];
		const results: unknown[] = [];
		const delaysMs: number[] = [];

		this.jobRetryDepth += 1;
		try {
			for (let attempt = startAttempt; ; attempt++) {
				attemptsRun.push(attempt);
				try {
					results.push(await this.runJob(name, data, { operationId: options.operationId, attempt }));
					releaseActiveDedupeJob(this.jobRegistry, this.registeredJobs, name, data, options.operationId);

					return { attemptsRun, results, delaysMs };
				} catch (error) {
					if (attempt >= totalAttempts) {
						releaseActiveDedupeJob(this.jobRegistry, this.registeredJobs, name, data, options.operationId);

						return { attemptsRun, results, delaysMs, error };
					}
					delaysMs.push(retryDelayMs(backoff, attempt));
				}
			}
		} finally {
			this.jobRetryDepth -= 1;
		}
	}

	/**
	 * Test driver: runs one operation through its registered `before`/`around`/`after`
	 * handlers around `execute`, with the production bus's isolation and rejection rules.
	 * An operation id outside the catalog refuses with `plugin.operation_phase_unsupported`
	 * and `execute` does not run.
	 */
	async runOperation<TId extends PluginOperationId>(
		id: TId,
		input: PluginOperationInput<TId>,
		execute: (input: PluginOperationInput<TId>) => Promise<PluginOperationOutput<TId>>,
	): Promise<PluginOperationOutput<TId>> {
		this.assertNotDisposed();

		return await runOperationDriver(this.operationTables, this.logger, this.hookTimeoutMs, id, input, execute);
	}

	/** Test driver: runs a registered scheduled task's handler under the job timeout budget. */
	async runTask(id: string): Promise<unknown> {
		this.assertNotDisposed("jobs");

		return await runTaskDriver(this.registeredTasks, id, this.jobTimeoutMs);
	}

	useCapability(capability: PluginCapabilityName): void {
		this.assertNotDisposed(capability);
		if (this.declaredCapabilities && !this.declaredCapabilities.has(capability)) {
			fail("validation", "plugin.capability_undeclared", `Plugin uses capability '${capability}' that is missing from plugin.json`, {
				capability,
			});
		}
		if (!this.legacyGrant && this.grantedCapabilities && !this.grantedCapabilities.has(capability)) {
			fail(
				"validation",
				"plugin.capability_not_granted",
				`Plugin uses capability '${capability}' that was not granted by an administrator`,
				{
					capability,
				},
			);
		}
	}

	/** Whether the capability is currently usable: declared and (legacy-granted or granted), as on the server. */
	hasCapability(capability: PluginCapabilityName): boolean {
		if (!this.declaresCapability(capability)) return false;

		return this.legacyGrant || (this.grantedCapabilities?.has(capability) ?? false);
	}

	/** Whether the manifest (or options) declares the capability at all, granted or not. */
	declaresCapability(capability: PluginCapabilityName): boolean {
		return this.declaredCapabilities?.has(capability) ?? false;
	}

	private assertNotDisposed(capability?: PluginCapabilityName): void {
		if (!this.disposed) return;
		fail(
			"forbidden",
			"plugin.scope_disposed",
			capability === undefined ? "Plugin scope is disposed" : `Plugin scope is disposed; capability '${capability}' is no longer usable`,
			capability === undefined ? undefined : { capability },
		);
	}

	/**
	 * The HTTP gate after the capability check, in the server's order: the
	 * per-minute quota is spent first (a fixed window on the injected clock,
	 * defaulting to 60 requests per minute and refused with
	 * `plugin.http.rate_limited`), then the declared hosts decide
	 * (`plugin.http.host_not_declared`). No real network is involved either way.
	 */
	private assertHttpRequestAllowed(capture: PluginTestHostHttpCapture): void {
		const now = this.now();
		if (this.httpQuotaWindowStart === undefined || now - this.httpQuotaWindowStart >= 60_000) {
			this.httpQuotaWindowStart = now;
			this.httpQuotaCount = 0;
		}
		if (this.httpQuotaCount >= this.httpRequestsPerMinute) {
			fail("too_many_requests", "plugin.http.rate_limited", `Plugin '${TEST_PLUGIN_ID}' exceeded its HTTP request quota`, {
				plugin: TEST_PLUGIN_ID,
				max: this.httpRequestsPerMinute,
				retryAfterSeconds: Math.ceil((this.httpQuotaWindowStart + 60_000 - now) / 1000),
			});
		}
		this.httpQuotaCount++;
		if (this.httpHosts === undefined) return;

		let url: URL;
		try {
			url = new URL(capture.url);
		} catch {
			fail("forbidden", "plugin.http.host_not_declared", `Plugin fetch to '${capture.url}' is outside the hosts declared in its manifest`, {
				host: capture.url,
			});
		}
		if (!isDeclaredHttpHostAllowed(url, this.httpHosts)) {
			fail(
				"forbidden",
				"plugin.http.host_not_declared",
				`Plugin fetch to '${url.hostname}' is outside the hosts declared in its manifest`,
				{
					host: url.hostname,
				},
			);
		}
	}

	private trackDetached(promise: Promise<unknown>): void {
		// emit isolates handler failures, so this only needs settlement tracking;
		// the holder hands the wrapper its own promise for the settle-time delete.
		const holder: { tracked?: Promise<void> | undefined } = {};
		const tracked = (async (): Promise<void> => {
			try {
				await promise;
			} catch {
				// emit isolates handler failures, so there is nothing to handle here.
			} finally {
				if (holder.tracked) this.detachedPromises.delete(holder.tracked);
			}
		})();
		holder.tracked = tracked;
		this.detachedPromises.add(tracked);
	}

	/** Waits until every detached emission (artifact/marker events) has settled, including ones handlers detach in turn. */
	async flush(): Promise<void> {
		while (this.detachedPromises.size > 0) {
			await Promise.allSettled(this.detachedPromises);
		}
	}

	/**
	 * Unloads the simulated plugin scope, like the server's cleanup: every
	 * later capability call refuses with `plugin.scope_disposed`, subscriptions
	 * (events, hooks, operations, rooms) are detached, in-flight detached
	 * emissions are drained, and registered providers/subtitle providers/
	 * analyzers are disposed in reverse order (a failing disposal is logged,
	 * never blocking the rest). Idempotent: a second call does nothing.
	 */
	async dispose(): Promise<void> {
		if (this.disposed) return;
		this.disposed = true;

		this.eventHandlers.clear();
		for (const hooks of [
			this.beforeArtifactCreateHooks,
			this.beforeMediaRecognitionHooks,
			this.beforeMetadataSaveHooks,
			this.beforeUserRegisterHooks,
			this.beforeUserLoginHooks,
			this.beforeUserCreateHooks,
			this.beforeUserDeleteHooks,
			this.beforeProfileCreateHooks,
			this.beforeStreamInitHooks,
			this.beforeSeekHooks,
			this.beforeDownloadQueueHooks,
			this.beforeNotificationCreateHooks,
			this.beforeLibraryCreateHooks,
			this.beforeSettingsUpdateHooks,
		]) {
			hooks.clear();
		}
		for (const handlers of Object.values(this.operationTables)) {
			handlers.before.length = 0;
			handlers.around.length = 0;
			handlers.after.length = 0;
		}
		this.testRooms.clear();
		this.onlineRoomUsers.clear();
		this.jobRegistry.activeDedupeJobs.clear();

		await this.flush();

		const entities = [...this.registeredProviders, ...this.registeredSubtitleProviders, ...this.registeredMediaAnalyzers].toReversed();
		for (const entity of entities) {
			try {
				await entity.dispose?.();
			} catch (error) {
				this.logger.error("Plugin capability disposal failed", error instanceof Error ? error : new Error(String(error)), {
					pluginId: TEST_PLUGIN_ID,
					entityId: entity.id,
				});
			}
		}
	}

	/**
	 * The host never inspects the config shape, so any object satisfies the
	 * contract at runtime and missing keys read as `undefined`; this guard is
	 * what lets the omitted-config default `{}` take the generic `Config` type.
	 */
	private isPluginConfig(value: unknown): value is Config {
		return typeof value === "object" && value !== null && !Array.isArray(value);
	}

	/** Gates a Promise-returning host method without turning a refusal into a synchronous throw. */
	private gated<T>(capability: PluginCapabilityName, work: () => T): Promise<T> {
		return asPromise(() => {
			this.useCapability(capability);

			return work();
		});
	}

	/**
	 * Test driver: fires one event at the registered handlers. As in production,
	 * a failing or slow handler never reaches the publisher.
	 */
	async emit<TEvent extends PluginEventName>(event: TEvent, input: PluginEventInput<TEvent>): Promise<void> {
		return await emitPluginEvent(this.eventHandlers, event, input, {
			concurrency: EVENT_CONCURRENCY,
			timeoutMs: this.eventHandlerTimeoutMs,
			logger: this.logger,
		});
	}

	setMediaFile(mediaFile: PluginMediaFile): void {
		this.mediaFiles.set(mediaFile.id, mediaFile);
	}

	/** Seeds the source-revision fingerprint returned by `media.getRevision`. */
	setMediaRevision(mediaFileId: string, revision: PluginMediaRevision | null): void {
		this.mediaRevisions.set(mediaFileId, revision === null ? null : structuredClone(revision));
	}

	/** Seeds the library list; `media.listAllMediaFiles` applies optional paging. */
	setAllMediaFiles(files: PluginMediaFileInfo[]): void {
		this.seededMediaFiles.length = 0;
		this.seededMediaFiles.push(...structuredClone(files));
	}

	/** Seeds the per-season episode files returned by `media.listEpisodeFilesBySeason`. */
	setEpisodeFilesBySeason(map: Map<string, PluginEpisodeMediaFile[]>): void {
		this.seededEpisodeFiles = structuredClone(map);
	}

	/** Seeds `ffmpeg.runAnalyse`; call `resetFfmpegAnalyseResult` to restore the stub. */
	setFfmpegAnalyseResult(result: PluginTestHostFfmpegAnalyseResult): void {
		this.ffmpegAnalyseResult = {
			exitCode: result.exitCode,
			...(result.stdout === undefined ? {} : { stdout: new Uint8Array(result.stdout) }),
			...(result.stderr === undefined ? {} : { stderr: result.stderr }),
		};
	}

	resetFfmpegAnalyseResult(): void {
		this.ffmpegAnalyseResult = null;
	}

	/** Seeds `ffmpeg.extractFrame`; call `resetFfmpegFrameResult` to restore the stub. The request is still validated first. */
	setFfmpegFrameResult(result: ExtractedFrame): void {
		this.ffmpegFrameResult = copyExtractedFrame(result);
	}

	resetFfmpegFrameResult(): void {
		this.ffmpegFrameResult = null;
	}

	/** Seeds `ffmpeg.extractSprite`; call `resetFfmpegSpriteResult` to restore the stub. The request is still validated first. */
	setFfmpegSpriteResult(result: ExtractedSprite): void {
		this.ffmpegSpriteResult = copyExtractedSprite(result);
	}

	resetFfmpegSpriteResult(): void {
		this.ffmpegSpriteResult = null;
	}

	setMetadataItem(metadata: MetadataItem): void {
		this.metadataItems.set(metadata.id, metadata);
	}

	/** Seeds per-profile viewings so discovery plugins can be exercised against history. */
	setHistoryEntries(entries: readonly PluginHistoryEntry[]): void {
		this.historyEntries.splice(0, this.historyEntries.length, ...entries.map((entry) => structuredClone(entry)));
	}

	/**
	 * Test driver: binds the shared simulated request context that `history`
	 * and `profilePolicies.getForProfile` are scoped to, the way production
	 * takes it from the plugin request context. Pass `undefined` for the
	 * background case (no request): history refuses with
	 * `plugin.history_context_required`, policy reads are trusted.
	 */
	setRequestContext(context: PluginTestHostRequestContext | undefined): void {
		this.requestContext =
			context === undefined
				? undefined
				: {
						profileId: context.profileId,
						user: context.user === undefined ? undefined : { ...context.user },
						isPublic: context.isPublic,
					};
	}

	/**
	 * Test driver: the legacy profile-only binding, kept as an alias of
	 * {@link setRequestContext} — it sets (or, with `undefined`, clears) only
	 * the profile of the shared context, leaving any bound user/public flag.
	 */
	setRequestProfile(profileId: string | undefined): void {
		if (this.requestContext === undefined && profileId === undefined) return;
		this.requestContext = { ...this.requestContext, profileId };
	}

	/** Seeds markers owned by the user or another plugin so scoping can be tested. */
	setExistingMarkers(mediaFileId: string, markers: readonly MediaMarker[]): void {
		this.storedMarkers.set(
			mediaFileId,
			markers.map((marker) => structuredClone(marker)),
		);
	}

	/** Test driver: every marker on the file, including user and other-plugin markers. */
	getAllMarkers(mediaFileId: string): MediaMarker[] {
		return structuredClone(this.storedMarkers.get(mediaFileId) ?? []);
	}

	getArtifactContent(artifactId: string): Uint8Array | undefined {
		const content = this.artifactContents.get(artifactId);

		return content ? new Uint8Array(content) : undefined;
	}

	/** The combined byte budget for KV writes and blob writes; both stores share one context, as in production. */
	private storageQuotaContext(): StorageQuotaContext {
		return { values: this.storedValues, blobs: this.storedBlobs, maxBytes: this.storageQuotaBytes, now: () => this.now() };
	}

	private assertKnownMediaFile(mediaFileId: string, code: ErrorCode = "media_file.not_found"): void {
		if (!this.mediaFiles.has(mediaFileId)) {
			fail("not_found", code, `Media file "${mediaFileId}" does not exist`);
		}
	}

	/**
	 * Serializes work per lock key like production's `KeyedMutex`: storage
	 * writes queue per storage key, and every blob operation queues on the one
	 * per-plugin key. A queued task starts only after the one before it
	 * settles. Production's mutex is not re-entrant, so a task on a key from
	 * inside that key's own locked task deadlocks there; this host refuses it
	 * loudly instead of hanging the test. The guard compares the lock token
	 * held by the async context against the key's active one, so a concurrent
	 * caller still queues normally and a continuation that outlives its task
	 * is not refused.
	 */
	private async runExclusive<T>(key: string, task: () => T | Promise<T>): Promise<T> {
		const held = this.#heldStorageLocks.getStore();
		const heldToken = held?.get(key);
		if (heldToken !== undefined && heldToken === this.activeStorageLocks.get(key)) {
			fail("conflict", "plugin.storage.lock_reentered", `Storage key "${key}" was written again from inside its own locked write`, {
				key,
			});
		}
		const previous = this.storageLocks.get(key) ?? Promise.resolve();
		let release!: () => void;
		const current = new Promise<void>((resolve) => {
			release = resolve;
		});
		this.storageLocks.set(key, current);
		await previous;
		const token = Symbol(key);
		this.activeStorageLocks.set(key, token);
		const heldAfter = new Map(held);
		heldAfter.set(key, token);
		try {
			return await this.#heldStorageLocks.run(heldAfter, task);
		} finally {
			if (this.activeStorageLocks.get(key) === token) this.activeStorageLocks.delete(key);
			release();
			if (this.storageLocks.get(key) === current) this.storageLocks.delete(key);
		}
	}

	private async runHook<TCandidate>(name: string, hooks: ReadonlySet<Hook<TCandidate>>, candidate: TCandidate): Promise<TCandidate> {
		this.assertNotDisposed("eventHandler");

		return await runPluginHook(name, hooks, candidate, { timeoutMs: this.hookTimeoutMs, logger: this.logger });
	}

	runBeforeMetadataSave(candidate: MetadataCandidate): Promise<MetadataCandidate> {
		return this.runHook("beforeMetadataSave", this.beforeMetadataSaveHooks, candidate);
	}

	/**
	 * Test driver: runs the `beforeMediaRecognition` hooks over a candidate.
	 * Deliberate deviation from production: a candidate changed outside its
	 * mutable fields throws here, where production drops the recognition
	 * instead of failing it — the driver refuses on every hook alike.
	 */
	runBeforeMediaRecognition(candidate: MediaRecognitionCandidate): Promise<MediaRecognitionCandidate> {
		return this.runHook("beforeMediaRecognition", this.beforeMediaRecognitionHooks, candidate);
	}

	runBeforeArtifactCreate(candidate: ArtifactCreationCandidate): Promise<ArtifactCreationCandidate> {
		return this.runHook("beforeArtifactCreate", this.beforeArtifactCreateHooks, candidate);
	}

	runBeforeUserRegister(candidate: UserRegistrationCandidate): Promise<UserRegistrationCandidate> {
		const normalized: UserRegistrationCandidate = {
			...candidate,
			headers: normalizePluginHeaders(candidate.headers, WITHHELD_REGISTRATION_HEADERS, (cause) =>
				fail("validation", "plugin.hook_candidate_invalid", "The beforeUserRegister candidate carried invalid headers", cause, {
					hook: "beforeUserRegister",
					field: "headers",
				}),
			),
		};

		return this.runHook("beforeUserRegister", this.beforeUserRegisterHooks, normalized);
	}

	runBeforeUserLogin(candidate: UserLoginCandidate): Promise<UserLoginCandidate> {
		return this.runHook("beforeUserLogin", this.beforeUserLoginHooks, candidate);
	}

	runBeforeUserCreate(candidate: UserCreationCandidate): Promise<UserCreationCandidate> {
		return this.runHook("beforeUserCreate", this.beforeUserCreateHooks, candidate);
	}

	runBeforeUserDelete(candidate: UserDeletionCandidate): Promise<UserDeletionCandidate> {
		return this.runHook("beforeUserDelete", this.beforeUserDeleteHooks, candidate);
	}

	runBeforeProfileCreate(candidate: ProfileCreationCandidate): Promise<ProfileCreationCandidate> {
		return this.runHook("beforeProfileCreate", this.beforeProfileCreateHooks, candidate);
	}

	runBeforeStreamInit(candidate: StreamInitCandidate): Promise<StreamInitCandidate> {
		return this.runHook("beforeStreamInit", this.beforeStreamInitHooks, candidate);
	}

	runBeforeSeek(candidate: SeekCandidate): Promise<SeekCandidate> {
		return this.runHook("beforeSeek", this.beforeSeekHooks, candidate);
	}

	runBeforeDownloadQueue(candidate: DownloadQueueCandidate): Promise<DownloadQueueCandidate> {
		return this.runHook("beforeDownloadQueue", this.beforeDownloadQueueHooks, candidate);
	}

	runBeforeNotificationCreate(candidate: NotificationCreationCandidate): Promise<NotificationCreationCandidate> {
		return this.runHook("beforeNotificationCreate", this.beforeNotificationCreateHooks, candidate);
	}

	private notificationCreateContext(): NotificationCreateContext {
		return {
			runBeforeNotificationCreate: (candidate) => this.runBeforeNotificationCreate(candidate),
			consumeNotificationSlot: () => this.consumeNotificationSlot(),
		};
	}

	/** Spends one of today's notification slots; the count resets with the injected clock's calendar day, as in production. */
	private consumeNotificationSlot(): void {
		const day = new Date(this.now()).toDateString();
		if (day !== this.notificationQuotaDay) {
			this.notificationQuotaDay = day;
			this.notificationCountToday = 0;
		}
		if (this.notificationCountToday >= this.notificationsPerDay) {
			fail(
				"validation",
				"plugin.notifications.rate_limited",
				`Plugin '${TEST_PLUGIN_ID}' exceeded the daily notification limit (${this.notificationsPerDay})`,
			);
		}
		this.notificationCountToday++;
	}

	runBeforeLibraryCreate(candidate: LibraryCreationCandidate): Promise<LibraryCreationCandidate> {
		return this.runHook("beforeLibraryCreate", this.beforeLibraryCreateHooks, candidate);
	}

	runBeforeSettingsUpdate(candidate: SettingsUpdateCandidate): Promise<SettingsUpdateCandidate> {
		return this.runHook("beforeSettingsUpdate", this.beforeSettingsUpdateHooks, candidate);
	}

	/** First denial wins; a throwing or slow policy fails closed, as it does in production. */
	async checkAccess(context: PluginAccessContext): Promise<PluginAccessDenial | undefined> {
		this.assertNotDisposed("accessPolicy");

		return await checkPluginAccess(this.registeredAccessPolicies, context, this.accessPolicyTimeoutMs);
	}
}

export function createPluginTestHost<Config extends PluginConfig = PluginConfig>(
	options: PluginTestHostOptions<Config> = {},
): PluginTestHost<Config> {
	return new PluginTestHost<Config>(options);
}

/**
 * A test host derived from a manifest: its declared capabilities, `apiVersion`,
 * HTTP hosts/quotas and storage quota come from the manifest unless `options`
 * overrides them; omitted HTTP quotas default to 60 requests per minute as on
 * the server, while an omitted storage quota stays unbounded. Unlike
 * {@link createPluginTestHost} without a manifest, this is never permissive — a
 * manifest that declares no capabilities gates every capability-gated host
 * method off. Grants follow the server: a v2 manifest grants nothing by default
 * (pass `capabilities: { granted }` or `legacyGrant: true` to opt in), while a
 * v1/omitted-version manifest auto-grants its declarations.
 */
export function createPluginManifestTestHost<Config extends PluginConfig = PluginConfig>(
	manifest: PluginTestHostManifestOptions,
	options: PluginTestHostOptions<Config> = {},
): PluginTestHost<Config> {
	return new PluginTestHost<Config>({ ...options, manifest: { ...manifest, ...options.manifest } });
}

/** The production logger's duration shape: minutes, seconds and milliseconds (`m:ss.mmm`). */
function formatDuration(ms: number): string {
	const totalSeconds = Math.floor(ms / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	const millis = Math.floor(ms % 1000)
		.toString()
		.padStart(3, "0");

	return `${minutes}:${seconds.toString().padStart(2, "0")}.${millis}`;
}

function createTestLogger(logs: PluginTestHostLogEntry[]): Logger {
	const makeLogger = (baseMeta?: LogMeta): Logger => {
		const record = (level: LogLevel, message: string, error?: unknown, meta?: LogMeta): void => {
			const merged = baseMeta === undefined && meta === undefined ? undefined : { ...baseMeta, ...meta };
			logs.push({
				level,
				message,
				...(error === undefined ? {} : { error }),
				...(merged === undefined ? {} : { meta: merged }),
			});
		};

		return {
			trace: (message, meta) => record("trace", message, undefined, meta),
			debug: (message, meta) => record("debug", message, undefined, meta),
			info: (message, meta) => record("info", message, undefined, meta),
			warn: (message, meta) => record("warn", message, undefined, meta),
			error: (message, error, meta) => record("error", message, error, meta),
			fatal: (message, error, meta) => record("fatal", message, error, meta),
			child: (context) => makeLogger({ ...baseMeta, ...context }),
			// Mirrors the production logger: the start entry is recorded at
			// once, and finishing records the finish label with the elapsed
			// `durationMs` and its `m:ss.mmm` formatting. The elapsed time
			// comes from the monotonic clock, like production, so a
			// wall-clock step cannot produce a negative duration.
			time: (label, meta) => {
				const startedAt = performance.now();
				record("info", label, undefined, meta);

				return (finishLabel, finishMeta) => {
					const durationMs = Math.round(performance.now() - startedAt);
					record("info", finishLabel, undefined, { ...finishMeta, durationMs, duration: formatDuration(durationMs) });
				};
			},
		};
	};

	return makeLogger();
}
