import { Value } from "@sinclair/typebox/value";
import type { Logger } from "../common/logger";
import type { PluginMediaFile } from "../common/media";
import type { CreateMediaMarker, MediaMarker } from "../common/media-markers";
import type { MetadataCandidate, MetadataItem } from "../common/metadata";
import type { PlaybackArtifact, PlaybackArtifactWrite } from "../common/playback";
import { playbackArtifactKinds } from "../common/playback.constants";
import {
	PLUGIN_ACCESS_POLICY_TIMEOUT_MS as ACCESS_POLICY_TIMEOUT_MS,
	PLUGIN_EVENT_CONCURRENCY as EVENT_CONCURRENCY,
	PLUGIN_EVENT_HANDLER_TIMEOUT_MS as EVENT_HANDLER_TIMEOUT_MS,
	PLUGIN_HOOK_TIMEOUT_MS as HOOK_TIMEOUT_MS,
	PLUGIN_MAX_ARTIFACT_BYTES as MAX_ARTIFACT_BYTES,
	PLUGIN_MAX_ARTIFACT_TOTAL_BYTES as MAX_ARTIFACT_TOTAL_BYTES,
	PLUGIN_MAX_BLOB_BYTES as MAX_BLOB_BYTES,
	PLUGIN_MAX_BLOB_RETENTION_MS as MAX_BLOB_RETENTION_MS,
	PLUGIN_MAX_BLOB_TOTAL_BYTES as MAX_BLOB_TOTAL_BYTES,
	PLUGIN_MAX_CONTENT_TYPE_LENGTH as MAX_CONTENT_TYPE_LENGTH,
	PLUGIN_MAX_STORAGE_KEY_LENGTH as MAX_STORAGE_KEY_LENGTH,
	PLUGIN_MAX_STORAGE_KEYS as MAX_STORAGE_KEYS,
	PLUGIN_MAX_STORAGE_VALUE_BYTES as MAX_STORAGE_VALUE_BYTES,
	PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES,
	PLUGIN_STORAGE_KEY_PATTERN as STORAGE_KEY_PATTERN,
} from "../common/plugin-runtime-limits";
import type { EffectiveProfilePolicy } from "../common/profile-policy.types";
import type { PluginAccessContext, PluginAccessDenial, PluginAccessPolicy } from "../plugin/access";
import { createPluginEventPayload, type PluginEventHandler, type PluginEventInput, type PluginEventName } from "../plugin/events";
import {
	type ArtifactCreationCandidate,
	type BeforeArtifactCreateHook,
	type BeforeDownloadQueueHook,
	type BeforeLibraryCreateHook,
	type BeforeMediaRecognitionHook,
	type BeforeMetadataSaveHook,
	type BeforeNotificationCreateHook,
	type BeforeProfileCreateHook,
	type BeforeSeekHook,
	type BeforeSettingsUpdateHook,
	type BeforeStreamInitHook,
	type BeforeUserCreateHook,
	type BeforeUserLoginHook,
	type BeforeUserRegisterHook,
	type DownloadQueueCandidate,
	type LibraryCreationCandidate,
	type MediaRecognitionCandidate,
	type NotificationCreationCandidate,
	PluginHookRejection,
	type ProfileCreationCandidate,
	type SeekCandidate,
	type SettingsUpdateCandidate,
	type StreamInitCandidate,
	type UserCreationCandidate,
	type UserLoginCandidate,
	type UserRegistrationCandidate,
} from "../plugin/hooks";
import type { PluginHttpMethod, PluginHttpResponse, PluginHttpRoute, PluginHttpStream, PluginHttpUser } from "../plugin/http";
import type { PluginOperationPhase } from "../plugin/manifest";
import type { OutgoingNotification, PluginAdminNotification, PluginNotification, PluginNotificationChannel } from "../plugin/notifications";
import { PLUGIN_OPERATION_CAPABILITIES, type PluginOperationId, type PluginOperations } from "../plugin/operations";
import type { PluginPolicyRuleInput, PluginProfilePolicies } from "../plugin/profile-policies";
import type { PluginRealtimeRooms, PluginRoom, PluginRoomMember, PluginRoomMessage, PluginRoomOptions } from "../plugin/realtime";
import {
	compareServiceVersions,
	isValidServiceId,
	isValidServiceRange,
	isValidServiceVersion,
	matchesServiceRange,
	type PluginServiceContract,
	type PluginServiceDescriptor,
	type PluginServices,
	type ServiceValue,
} from "../plugin/services";
import type { PluginBlob, PluginBlobMetadata, PluginBlobWriteOptions } from "../plugin/storage";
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
	PluginHistoryStats,
	PluginHost,
	PluginJobContext,
	PluginJobDefinition,
	PluginJobHandle,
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
} from "../plugin/types";
import type { PluginCapabilityName } from "../plugin/vocabulary";

export interface EnqueuedPluginJob {
	name: string;
	data: unknown;
	options?: PluginEnqueueOptions | undefined;
}

/** One operation interception recorded by the test host. */
export interface PluginOperationRegistration {
	id: PluginOperationId;
	phase: PluginOperationPhase;
}

/** Capabilities the plugin declares in `plugin.json`; an omitted set keeps the old permissive host. */
export type PluginTestHostConfig = Readonly<Record<string, unknown>> & {
	declaredCapabilities?: readonly PluginCapabilityName[] | undefined;
};

/** Inputs a test supplies to `callRoute`; only method and path are required. */
export interface PluginTestHostRouteRequest {
	params?: Readonly<Record<string, string>> | undefined;
	query?: Readonly<Record<string, string>> | undefined;
	body?: unknown;
	rawBody?: Uint8Array | undefined;
	headers?: Readonly<Record<string, string>> | undefined;
	user?: PluginHttpUser | undefined;
}

/** The response the test host returns from `callRoute`. */
export interface PluginTestHostRouteResponse {
	status: number;
	headers: Record<string, string>;
	body: unknown;
	/**
	 * A live streaming payload, forwarded unbuffered. When a handler supplies
	 * both `body` and `stream`, both are preserved: `body` is the buffered value
	 * and `stream` is what the production host would send to the client.
	 */
	stream?: PluginHttpStream | undefined;
}

/** One realtime call captured by the test host; `target` holds the user, profile or session id. */
export interface PluginRealtimeCapture {
	target?: string | undefined;
	/** Production-shaped event name: `plugin:test-plugin:<event>`. */
	type: string;
	/** The unprefixed event name the plugin passed to the host. */
	rawType: string;
	payload: unknown;
}

/** One room message the test host delivered, with the users it targeted. */
export interface PluginRoomCapture {
	/** Fixed production-shaped event name: `plugin:test-plugin:room`. */
	readonly type: string;
	readonly payload: PluginRoomMessage;
	readonly targets: readonly string[];
}

/** Optional driver inputs for `runJob`; the registration API is unchanged. */
export interface PluginTestHostJobOptions {
	operationId?: string | undefined;
}

/** Seeded result for `ffmpeg.runAnalyse`; unset means the host's success stub. */
export interface PluginTestHostFfmpegAnalyseResult {
	exitCode: number;
	stdout?: Uint8Array | undefined;
	stderr?: string | undefined;
}

/** The mock acts as one plugin; production stamps that id on everything it writes. */
const TEST_PLUGIN_ID = "test-plugin";

/** Production namespaces every plugin realtime event with its plugin id. */
function pluginRealtimeType(type: string): string {
	return `plugin:${TEST_PLUGIN_ID}:${type}`;
}

interface TestRoomMember {
	readonly userId: string;
	readonly profileId?: string | undefined;
	readonly joinedAt: string;
}

interface TestRoomEntry {
	readonly id: string;
	readonly optionsKey: string;
	readonly members: Map<string, TestRoomMember>;
	readonly api: PluginRoom;
	closed: boolean;
}

/** Stable comparison for idempotent `open`, independent of metadata key order. */
function roomOptionsKey(options: PluginRoomOptions | undefined): string {
	const metadata = Object.entries(options?.metadata ?? {}).toSorted(([left], [right]) => left.localeCompare(right));

	return JSON.stringify({ maxMembers: options?.maxMembers ?? null, metadata });
}

const VALID_ARTIFACT_KINDS: ReadonlySet<string> = new Set(playbackArtifactKinds);

/** One rule for artifact content types, used on both the write and the hook result. */
function assertArtifactContentType(contentType: string): void {
	if (!PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES.includes(contentType)) {
		fail("validation", "artifact.invalid_content_type", `Content type "${contentType}" is not allowed`);
	}
}

type ErrorCategory = "validation" | "not_found" | "forbidden" | "conflict" | "internal";

/** A production-shaped error: code and category are what a plugin can branch on. */
export class PluginTestHostError extends Error {
	readonly category: ErrorCategory;
	readonly code: string;
	readonly params?: Record<string, string | number> | undefined;

	constructor(category: ErrorCategory, code: string, message: string, cause?: Error, params?: Record<string, string | number>) {
		super(message, cause === undefined ? undefined : { cause });
		this.name = "PluginTestHostError";
		this.category = category;
		this.code = code;
		this.params = params;
	}
}

function fail(
	category: ErrorCategory,
	code: string,
	message: string,
	causeOrParams?: Error | Record<string, string | number>,
	params?: Record<string, string | number>,
): never {
	if (causeOrParams instanceof Error) throw new PluginTestHostError(category, code, message, causeOrParams, params);
	throw new PluginTestHostError(category, code, message, undefined, causeOrParams);
}

/** Discards all output; the test host logger must never emit logs. */
function noop(): void {
	// Intentionally silent.
}

/**
 * In-memory twin of the production service registry: same stable codes, same
 * highest-compatible-version resolution, no sandboxed copies of implementations.
 */
class TestServiceRegistry implements PluginServices {
	private readonly registrations = new Map<string, Map<string, { pluginId: string; implementation: unknown }>>();
	private readonly gate: () => void;

	constructor(gate: () => void) {
		this.gate = gate;
	}

	provide<T>(contract: PluginServiceContract, implementation: ServiceValue<T>): () => void;
	provide(contract: PluginServiceContract, implementation: unknown): () => void {
		this.gate();
		if (!isValidServiceId(contract.id)) fail("validation", "plugin.service_invalid_id", "Invalid service id", { id: contract.id });
		if (!isValidServiceVersion(contract.version))
			fail("validation", "plugin.service_invalid_version", "Invalid service version", { version: contract.version });

		let versions = this.registrations.get(contract.id);
		if (!versions) {
			versions = new Map();
			this.registrations.set(contract.id, versions);
		}
		if (versions.has(contract.version))
			fail("conflict", "plugin.service_duplicate", `Service ${contract.id}@${contract.version} already provided`, {
				id: contract.id,
				version: contract.version,
			});

		const registration = { pluginId: TEST_PLUGIN_ID, implementation };
		versions.set(contract.version, registration);

		return () => {
			if (this.registrations.get(contract.id)?.get(contract.version) === registration)
				this.registrations.get(contract.id)?.delete(contract.version);
		};
	}

	get<T>(id: string, range?: string): ServiceValue<T> | undefined;
	get(id: string, range?: string): unknown {
		this.gate();
		if (!isValidServiceRange(range)) fail("validation", "plugin.service_invalid_range", "Invalid service range", { range: range ?? "" });

		const versions = this.registrations.get(id);
		if (!versions) return undefined;
		const matching = [...versions.entries()]
			.filter(([version]) => matchesServiceRange(version, range))
			.toSorted(([a], [b]) => compareServiceVersions(b, a));

		return matching[0]?.[1].implementation;
	}

	require<T>(id: string, range?: string): ServiceValue<T>;
	require(id: string, range?: string): unknown {
		const implementation = this.get(id, range);
		if (implementation === undefined) {
			const versions = this.registrations.get(id);
			fail(
				versions ? "validation" : "not_found",
				versions ? "plugin.service_incompatible" : "plugin.service_missing",
				versions ? `No compatible service: ${id}` : `Missing service: ${id}`,
				{ id },
			);
		}

		return implementation;
	}

	list(): PluginServiceDescriptor[] {
		this.gate();
		const descriptors: PluginServiceDescriptor[] = [];
		for (const [id, versions] of this.registrations) {
			for (const [version, registration] of versions) descriptors.push({ id, version, pluginId: registration.pluginId });
		}

		return descriptors.toSorted((a, b) => a.id.localeCompare(b.id) || compareServiceVersions(b.version, a.version));
	}
}

/** A declared write capability is visible but cannot be faked safely in memory. */
function unsupported(capability: PluginCapabilityName): never {
	return fail("internal", "plugin.test_host_unsupported", `The in-memory test host does not implement ${capability}`, { capability });
}

function unsupportedMediaWrite(): PluginMediaWrite {
	return {
		move: () => asPromise(() => unsupported("mediaWrite")),
		rename: () => asPromise(() => unsupported("mediaWrite")),
		delete: () => asPromise(() => unsupported("mediaWrite")),
	};
}

function unsupportedMetadataWrite(): PluginMetadataWrite {
	return {
		update: () => asPromise(() => unsupported("metadataWrite")),
		setUserRating: () => asPromise(() => unsupported("metadataWrite")),
		setTags: () => asPromise(() => unsupported("metadataWrite")),
		setWatched: () => asPromise(() => unsupported("metadataWrite")),
	};
}

function timeoutFromConfig(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

async function withTimeout<T>(work: () => T | Promise<T>, timeoutMs: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const deadline = new Promise<never>((_resolve, reject) => {
		timer = setTimeout(() => reject(new PluginTestHostError("internal", "plugin.timeout", `Timed out after ${timeoutMs}ms`)), timeoutMs);
	});

	try {
		const running = (async (): Promise<T> => work())();
		return await Promise.race([running, deadline]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}

/** Core publishers fire events without waiting for plugin handlers, as in production. */
function detach(promise: Promise<unknown>): void {
	promise.catch(() => {
		// emit isolates handler failures, so there is nothing to handle here.
	});
}

/** Turns a synchronous validation failure into the rejection the host interface promises. */
function asPromise<T>(work: () => T): Promise<T> {
	try {
		return Promise.resolve(work());
	} catch (error) {
		return Promise.reject(error);
	}
}

function deepFreeze<T>(value: T): T {
	if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
		Object.freeze(value);
		for (const child of Object.values(value)) deepFreeze(child);
	}

	return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPluginHttpResponse(value: unknown): value is PluginHttpResponse {
	if (!isRecord(value)) return false;
	const status = value.status;
	if (status !== undefined && (typeof status !== "number" || !Number.isInteger(status) || status < 100 || status > 599)) {
		return false;
	}
	const headers = value.headers;
	if (headers === undefined) return true;
	if (!isRecord(headers)) return false;

	return Object.values(headers).every((entry) => typeof entry === "string");
}

/** Consumes a plugin HTTP stream and decodes its bytes as text. */
export async function readStream(stream: PluginHttpStream): Promise<string> {
	const decoder = new TextDecoder();
	let text = "";
	if ("getReader" in stream) {
		const reader = stream.getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			text += decoder.decode(value, { stream: true });
		}
	} else {
		for await (const chunk of stream) text += decoder.decode(chunk, { stream: true });
	}

	return text + decoder.decode();
}

/** Reads the stream from a `callRoute` result; returns an empty string when there is none. */
export function readRouteStream(result: PluginTestHostRouteResponse): Promise<string> {
	return result.stream === undefined ? Promise.resolve("") : readStream(result.stream);
}

/** Bounded, fail-isolated fan-out — the real bus never lets one handler break the others. */
async function mapConcurrent<T, TResult>(
	items: readonly T[],
	concurrency: number,
	work: (item: T) => Promise<TResult>,
): Promise<TResult[]> {
	const results: TResult[] = [];
	let next = 0;
	const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
		while (next < items.length) {
			const index = next++;
			const item = items[index];
			if (item === undefined) continue;
			results[index] = await work(item);
		}
	});

	await Promise.all(workers);

	return results;
}

type Hook<TCandidate> = (context: { readonly candidate: Readonly<TCandidate> }) => TCandidate | undefined | Promise<TCandidate | undefined>;

type ErasedEventHandler = (payload: never) => void | Promise<void>;

export class PluginTestHost implements PluginHost {
	readonly logger: Logger = createTestLogger();
	readonly config: Readonly<Record<string, unknown>> = {};
	readonly http = {
		fetch: (): Promise<Response> => this.gated("httpFetch", () => new Response("")),
	};
	readonly registeredProviders: MetadataProvider[] = [];
	readonly registeredSubtitleProviders: SubtitleProvider[] = [];
	readonly registeredMediaAnalyzers: MediaAnalyzer[] = [];
	readonly registeredJobs: PluginJobDefinition[] = [];
	readonly registeredTasks: PluginScheduledTaskDefinition[] = [];
	readonly registeredRoutes: PluginHttpRoute[] = [];
	readonly registeredAccessPolicies: PluginAccessPolicy[] = [];
	readonly registeredOperations: PluginOperationRegistration[] = [];
	readonly operations: PluginOperations = {
		before: (id) => {
			this.useCapability(PLUGIN_OPERATION_CAPABILITIES[id]);
			this.registeredOperations.push({ id, phase: "before" });
		},
		around: (id) => {
			this.useCapability(PLUGIN_OPERATION_CAPABILITIES[id]);
			this.registeredOperations.push({ id, phase: "around" });
		},
		after: (id) => {
			this.useCapability(PLUGIN_OPERATION_CAPABILITIES[id]);
			this.registeredOperations.push({ id, phase: "after" });
		},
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
	private readonly metadataItems = new Map<string, MetadataItem>();
	private readonly historyEntries: PluginHistoryEntry[] = [];
	private readonly storedValues = new Map<string, string>();
	private readonly storageLocks = new Map<string, Promise<unknown>>();
	private readonly storedBlobs = new Map<string, { metadata: PluginBlobMetadata; content: Uint8Array }>();
	private readonly storedArtifacts = new Map<string, PlaybackArtifact[]>();
	private readonly artifactContents = new Map<string, Uint8Array>();
	private readonly storedMarkers = new Map<string, MediaMarker[]>();
	private readonly testRooms = new Map<string, TestRoomEntry>();
	/** Presence has no sockets in the test host; tests seed it explicitly. */
	private readonly onlineRoomUsers = new Set<string>();

	private readonly eventHandlers = new Map<PluginEventName, Set<ErasedEventHandler>>();
	private readonly beforeArtifactCreateHooks = new Set<BeforeArtifactCreateHook>();
	private readonly beforeMediaRecognitionHooks = new Set<BeforeMediaRecognitionHook>();
	private readonly beforeMetadataSaveHooks = new Set<BeforeMetadataSaveHook>();
	private readonly beforeUserRegisterHooks = new Set<BeforeUserRegisterHook>();
	private readonly beforeUserLoginHooks = new Set<Hook<UserLoginCandidate>>();
	private readonly beforeUserCreateHooks = new Set<BeforeUserCreateHook>();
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
	private jobRunCount = 0;

	readonly providers = {
		register: (provider: MetadataProvider): Promise<void> => {
			this.useCapability("metadataProvider");
			this.registeredProviders.push(provider);

			return Promise.resolve();
		},
		list: (): Promise<ProviderStatus[]> =>
			this.gated("providerAccess", () =>
				this.registeredProviders.map((provider) => ({
					id: provider.id,
					name: provider.name,
					version: provider.version,
					pluginId: TEST_PLUGIN_ID,
				})),
			),
		search: (_request: ProviderSearchRequest): Promise<ProviderSearchResponse[]> => this.gated("providerAccess", () => []),
		getDetails: (_providerId: string, _type: ProviderMediaType, _externalId: string): Promise<ProviderMetadataResult | null> =>
			this.gated("providerAccess", () => null),
		getSeasonDetails: (_providerId: string, _externalId: string, _seasonNumber: number): Promise<ProviderSeasonResult | null> =>
			this.gated("providerAccess", () => null),
		resolveDetails: (_type: ProviderMediaType, _title: string, _year?: number): Promise<ProviderMetadataResult | null> =>
			this.gated("providerAccess", () => null),
		discover: (_request: ProviderDiscoveryRequest): Promise<ProviderDiscoveryResult | null> => this.gated("providerAccess", () => null),
		getGenres: (_type: ProviderMediaType, _providerId?: string): Promise<ProviderResultGenre[]> => this.gated("providerAccess", () => []),
	};

	readonly subtitles = {
		register: (provider: SubtitleProvider): Promise<void> => {
			this.useCapability("subtitleProvider");
			this.registeredSubtitleProviders.push(provider);

			return Promise.resolve();
		},
	};

	readonly media = {
		get: (mediaFileId: string): Promise<PluginMediaFile | null> => this.gated("mediaRead", () => this.mediaFiles.get(mediaFileId) ?? null),
		getRevision: (mediaFileId: string): Promise<PluginMediaRevision | null> =>
			this.gated("mediaRead", () => structuredClone(this.mediaRevisions.get(mediaFileId) ?? null)),
		listEpisodeFilesBySeason: (): Promise<Map<string, PluginEpisodeMediaFile[]>> =>
			this.gated("mediaRead", () => structuredClone(this.seededEpisodeFiles)),
		listAllMediaFiles: (options?: { limit?: number; offset?: number }): Promise<PluginMediaFileInfo[]> =>
			this.gated("mediaRead", () => {
				const offset = options?.offset ?? 0;
				const end = options?.limit === undefined ? undefined : offset + options.limit;

				return structuredClone(this.seededMediaFiles.slice(offset, end));
			}),
		registerAnalyzer: (analyzer: MediaAnalyzer): Promise<void> => {
			this.useCapability("mediaAnalyzer");
			this.registeredMediaAnalyzers.push(analyzer);

			return Promise.resolve();
		},
	};

	readonly metadata = {
		get: (metadataId: string): Promise<MetadataItem | null> => this.gated("metadataRead", () => this.metadataItems.get(metadataId) ?? null),
		list: (options: { limit?: number; offset?: number }): Promise<MetadataItem[]> =>
			this.gated("metadataRead", () => {
				const offset = options.offset ?? 0;
				const end = options.limit === undefined ? undefined : offset + options.limit;

				return structuredClone([...this.metadataItems.values()].slice(offset, end));
			}),
		findByExternalId: (providerId: string, externalId: string, type: ProviderMediaType): Promise<MetadataAvailability | null> =>
			this.gated("metadataRead", () => this.findAvailability(providerId, externalId, type)),
		findManyByExternalIds: (providerId: string, externalIds: readonly string[], type: ProviderMediaType): Promise<MetadataAvailability[]> =>
			this.gated("metadataRead", () =>
				externalIds
					.map((externalId) => this.findAvailability(providerId, externalId, type))
					.filter((availability): availability is MetadataAvailability => availability !== null),
			),
	};

	readonly artifacts = {
		list: (mediaFileId: string): Promise<PlaybackArtifact[]> =>
			this.gated("artifactsRead", () => structuredClone(this.storedArtifacts.get(mediaFileId) ?? [])),
		write: async (artifact: PlaybackArtifactWrite): Promise<PlaybackArtifact> => {
			this.useCapability("artifactsWrite");
			const size = artifact.content instanceof Blob ? artifact.content.size : artifact.content.byteLength;
			if (!(artifact.mediaFileId && VALID_ARTIFACT_KINDS.has(artifact.kind))) {
				fail("validation", "artifact.invalid_request", "An artifact needs a media file and a supported kind");
			}
			assertArtifactContentType(artifact.contentType);
			if (size > MAX_ARTIFACT_BYTES) fail("validation", "artifact.too_large", `Artifact must not exceed ${MAX_ARTIFACT_BYTES} bytes`);
			// Gates run before hooks, so a refused write has no hook side effects.
			const storedBytes = [...this.artifactContents.values()].reduce((total, bytes) => total + bytes.byteLength, 0);
			if (storedBytes + size > MAX_ARTIFACT_TOTAL_BYTES) {
				fail("validation", "plugin.artifact.quota_exceeded", "Plugin artifact quota exceeded");
			}
			const candidate = await this.runBeforeArtifactCreate({
				mediaFileId: artifact.mediaFileId,
				kind: artifact.kind,
				contentType: artifact.contentType,
				size,
			});
			// A hook may rename the kind to another valid one, but not move the
			// artifact or change its size — the same rule the store applies.
			if (candidate.mediaFileId !== artifact.mediaFileId || candidate.size !== size || !VALID_ARTIFACT_KINDS.has(candidate.kind)) {
				fail("validation", "plugin.artifact_candidate_invalid", "A hook may not change an artifact's file, size or kind");
			}
			assertArtifactContentType(candidate.contentType);
			this.assertKnownMediaFile(candidate.mediaFileId, "artifact.not_found");
			const content =
				artifact.content instanceof Blob ? new Uint8Array(await artifact.content.arrayBuffer()) : new Uint8Array(artifact.content);
			const id = crypto.randomUUID();
			const storedArtifact: PlaybackArtifact = {
				id,
				mediaFileId: candidate.mediaFileId,
				pluginId: TEST_PLUGIN_ID,
				kind: candidate.kind,
				url: `/v1/media-files/${candidate.mediaFileId}/artifacts/${id}`,
				contentType: candidate.contentType,
				createdAt: new Date().toISOString(),
			};
			this.artifactContents.set(storedArtifact.id, content);
			const mediaArtifacts = this.storedArtifacts.get(candidate.mediaFileId) ?? [];
			mediaArtifacts.push(storedArtifact);
			this.storedArtifacts.set(candidate.mediaFileId, mediaArtifacts);
			detach(
				this.emit("artifact.created", {
					mediaFileId: storedArtifact.mediaFileId,
					artifactId: storedArtifact.id,
					artifactType: storedArtifact.kind,
				}),
			);

			return storedArtifact;
		},
		deleteByKind: (mediaFileId: string, kind: string): Promise<number> =>
			this.gated("artifactsWrite", () => {
				const kept: PlaybackArtifact[] = [];
				const removedIds: string[] = [];
				for (const artifact of this.storedArtifacts.get(mediaFileId) ?? []) {
					if (artifact.pluginId === TEST_PLUGIN_ID && artifact.kind === kind) removedIds.push(artifact.id);
					else kept.push(artifact);
				}
				for (const id of removedIds) this.artifactContents.delete(id);
				if (kept.length === 0) this.storedArtifacts.delete(mediaFileId);
				else this.storedArtifacts.set(mediaFileId, kept);

				return removedIds.length;
			}),
	};

	readonly ffmpeg = {
		runAnalyse: (): Promise<{ exitCode: number; stderr: string; stdout?: Uint8Array }> =>
			this.gated("ffmpegRun", () => {
				const result = this.ffmpegAnalyseResult;
				if (!result) return { exitCode: 0, stderr: "" };

				return {
					exitCode: result.exitCode,
					stderr: result.stderr ?? "",
					...(result.stdout === undefined ? {} : { stdout: new Uint8Array(result.stdout) }),
				};
			}),
		extractFrame: (request: FrameExtractionRequest): Promise<ExtractedFrame> =>
			this.gated("ffmpegRun", () => ({
				content: new Uint8Array([0]),
				contentType: request.format === "jpeg" ? "image/jpeg" : "image/webp",
			})),
		extractSprite: (request: SpriteExtractionRequest): Promise<ExtractedSprite> =>
			this.gated("ffmpegRun", () => ({
				content: new Uint8Array([0]),
				contentType: request.format === "jpeg" ? "image/jpeg" : "image/webp",
				frameWidth: request.width,
				frameHeight: request.height,
				columns: request.columns,
				rows: Math.ceil(request.timeMs.length / request.columns),
			})),
	};

	readonly jobs = {
		register: <TData = unknown, TResult = unknown>(definition: PluginJobDefinition<TData, TResult>): Promise<void> => {
			this.useCapability("jobs");
			this.registeredJobs.push(definition);

			return Promise.resolve();
		},
		enqueue: (name: string, data: unknown, options?: PluginEnqueueOptions): Promise<PluginJobHandle> => {
			this.useCapability("jobs");
			this.enqueuedJobs.push({ name, data, options });

			return Promise.resolve({ id: crypto.randomUUID(), name, operationId: options?.operationId });
		},
		enqueueMany: (
			name: string,
			items: Array<{ data: unknown; options?: PluginEnqueueOptions }>,
			commonOptions?: { operationId?: string; reference?: { type: string; id: string } },
		): Promise<PluginJobHandle[]> => {
			this.useCapability("jobs");
			const handles: PluginJobHandle[] = [];
			const opId = commonOptions?.operationId ?? crypto.randomUUID();
			for (const item of items) {
				const opts = { ...item.options, operationId: item.options?.operationId ?? opId };
				this.enqueuedJobs.push({ name, data: item.data, options: opts });
				handles.push({ id: crypto.randomUUID(), name, operationId: opId });
			}

			return Promise.resolve(handles);
		},
	};

	readonly tasks = {
		register: (task: PluginScheduledTaskDefinition): Promise<void> => {
			this.useCapability("jobs");
			this.registeredTasks.push(task);

			return Promise.resolve();
		},
	};

	readonly routes = {
		register: (route: PluginHttpRoute): Promise<void> => {
			this.useCapability(route.access === "public" ? "httpPublicRoute" : "httpRoute");
			this.registeredRoutes.push(route);

			return Promise.resolve();
		},
	};

	readonly access = {
		register: (policy: PluginAccessPolicy): void => {
			this.useCapability("accessPolicy");
			if (!policy.id.trim()) fail("validation", "plugin.access_policy_id_required", "An access policy needs a non-empty id");
			if (this.registeredAccessPolicies.some((registered) => registered.id === policy.id)) {
				fail("conflict", "plugin.access_policy_duplicate", `Access policy "${policy.id}" is already registered`);
			}
			this.registeredAccessPolicies.push(policy);
		},
	};

	readonly notifications = {
		create: (notification: PluginNotification): Promise<void> => {
			this.useCapability("notification");
			this.createdNotifications.push(structuredClone(notification));

			return Promise.resolve();
		},
		createForAdmins: (notification: PluginAdminNotification): Promise<void> => {
			this.useCapability("notification");
			this.createdAdminNotifications.push(structuredClone(notification));

			return Promise.resolve();
		},
	};

	/** Channels registered through `host.notificationChannels` during tests. */
	readonly registeredChannels: PluginNotificationChannel[] = [];

	readonly notificationChannels = {
		register: (channel: PluginNotificationChannel): void => {
			this.useCapability("notificationChannel");
			this.registeredChannels.push(channel);
		},
	};

	/** Deliver an outgoing notification to every registered test channel. */
	async deliverToChannels(notification: OutgoingNotification): Promise<void> {
		for (const channel of this.registeredChannels) await channel.deliver(notification);
	}

	readonly realtime = {
		broadcast: (type: string, payload: unknown): void => {
			this.useCapability("eventHandler");
			this.realtimeBroadcasts.push({ type: pluginRealtimeType(type), rawType: type, payload });
		},
		sendToUser: (userId: string, type: string, payload: unknown): void => {
			this.useCapability("eventHandler");
			this.realtimeToUsers.push({ target: userId, type: pluginRealtimeType(type), rawType: type, payload });
		},
		sendToProfile: (profileId: string, type: string, payload: unknown): void => {
			this.useCapability("eventHandler");
			this.realtimeToProfiles.push({ target: profileId, type: pluginRealtimeType(type), rawType: type, payload });
		},
		sendToSession: (sessionId: string, type: string, payload: unknown): void => {
			this.useCapability("eventHandler");
			this.realtimeToSessions.push({ target: sessionId, type: pluginRealtimeType(type), rawType: type, payload });
		},
		rooms: this.createRoomCapability(),
	};

	/** In-memory room registry with the same wire shape as the production host. */
	private createRoomCapability(): PluginRealtimeRooms {
		const liveRoom = (id: string): TestRoomEntry => {
			const room = this.testRooms.get(id);
			if (!room || room.closed) fail("not_found", "plugin.room_not_found", `Room "${id}" is not open`, { roomId: id });

			return room;
		};
		return {
			open: (id, options) => {
				this.useCapability("realtimeRooms");
				if (!id.trim()) fail("validation", "plugin.room_id_required", "A room needs a non-empty id");
				const optionsKey = roomOptionsKey(options);
				const existing = this.testRooms.get(id);
				if (existing && !existing.closed) {
					if (existing.optionsKey !== optionsKey) {
						fail("conflict", "plugin.room_options_conflict", `Room "${id}" is open with different options`, { roomId: id });
					}

					return existing.api;
				}

				const entry: TestRoomEntry = {
					id,
					optionsKey,
					members: new Map(),
					closed: false,
					api: {
						id,
						addMember: (member) => {
							this.useCapability("realtimeRooms");
							const room = liveRoom(id);
							if (!member.userId.trim()) fail("validation", "plugin.room_user_required", "A room member needs a user id");
							if (room.members.has(member.userId)) return;
							room.members.set(member.userId, {
								userId: member.userId,
								...(member.profileId === undefined ? {} : { profileId: member.profileId }),
								joinedAt: new Date().toISOString(),
							});
						},
						removeMember: (userId) => {
							this.useCapability("realtimeRooms");
							liveRoom(id).members.delete(userId);
						},
						members: () => {
							this.useCapability("realtimeRooms");

							return [...liveRoom(id).members.values()].map(
								(member): PluginRoomMember => ({
									userId: member.userId,
									...(member.profileId === undefined ? {} : { profileId: member.profileId }),
									joinedAt: member.joinedAt,
									online: this.onlineRoomUsers.has(member.userId),
								}),
							);
						},
						send: (type, payload) => {
							this.useCapability("realtimeRooms");
							const room = liveRoom(id);
							this.realtimeRoomSends.push({
								type: pluginRealtimeType("room"),
								payload: { roomId: id, type, data: payload },
								targets: [...room.members.keys()],
							});
						},
						close: (reason) => {
							this.useCapability("realtimeRooms");
							const room = liveRoom(id);
							room.closed = true;
							this.testRooms.delete(id);
							this.realtimeRoomClosures.push({ roomId: id, ...(reason === undefined ? {} : { reason }) });
						},
					},
				};
				this.testRooms.set(id, entry);

				return entry.api;
			},
			get: (id) => {
				this.useCapability("realtimeRooms");
				const room = this.testRooms.get(id);

				return room && !room.closed ? room.api : undefined;
			},
			list: () => {
				this.useCapability("realtimeRooms");

				return [...this.testRooms.values()].filter((room) => !room.closed).map((room) => room.api);
			},
		};
	}

	/** Test driver: seeds the `online` flag reported by `room.members()`. */
	setRoomMemberOnline(userId: string, online: boolean): void {
		if (online) this.onlineRoomUsers.add(userId);
		else this.onlineRoomUsers.delete(userId);
	}

	readonly storage = {
		get: (key: string): Promise<unknown> =>
			this.gated("storage", () => {
				assertStorageKey(key);

				return this.readStoredValue(key);
			}),
		set: (key: string, value: unknown): Promise<void> =>
			this.gated("storage", () => {
				this.setStoredValue(key, value);
			}),
		update: (key: string, updater: (current: unknown) => unknown): Promise<unknown> =>
			this.gated("storage", () =>
				this.runExclusive(key, async () => {
					assertStorageKey(key);
					const next = await updater(this.readStoredValue(key));
					this.setStoredValue(key, next);

					return next;
				}),
			),
		delete: (key: string): Promise<void> =>
			this.gated("storage", () => {
				assertStorageKey(key);
				this.storedValues.delete(key);
			}),
		list: (prefix?: string): Promise<string[]> =>
			this.gated("storage", () =>
				[...this.storedValues.keys()]
					.filter((key) => !prefix || key.startsWith(prefix))
					.toSorted()
					.slice(0, MAX_STORAGE_KEYS),
			),
		putBlob: async (key: string, content: Blob | Uint8Array, options: PluginBlobWriteOptions): Promise<PluginBlobMetadata> => {
			this.useCapability("storage");
			assertStorageKey(key);
			const bytes = content instanceof Blob ? new Uint8Array(await content.arrayBuffer()) : new Uint8Array(content);
			if (bytes.byteLength > MAX_BLOB_BYTES)
				fail("validation", "plugin.blob.too_large", `Plugin blob must not exceed ${MAX_BLOB_BYTES} bytes`);
			if (!options.contentType.trim() || options.contentType.length > MAX_CONTENT_TYPE_LENGTH) {
				fail("validation", "plugin.blob.invalid_content_type", "Plugin blob needs a non-blank content type");
			}
			if (!Number.isInteger(options.expiresInMs) || options.expiresInMs <= 0 || options.expiresInMs > MAX_BLOB_RETENTION_MS) {
				fail("validation", "plugin.blob.invalid_retention", `Plugin blob retention must be between 1 and ${MAX_BLOB_RETENTION_MS} ms`);
			}
			this.purgeExpiredBlobs();
			const replaced = this.storedBlobs.get(key)?.content.byteLength ?? 0;
			const used = [...this.storedBlobs.values()].reduce((total, blob) => total + blob.content.byteLength, 0) - replaced;
			if (used + bytes.byteLength > MAX_BLOB_TOTAL_BYTES) {
				fail("validation", "plugin.blobs_quota_exceeded", "Plugin blob storage quota exceeded");
			}
			const createdAt = new Date();
			const metadata: PluginBlobMetadata = {
				key,
				contentType: options.contentType,
				size: bytes.byteLength,
				createdAt: createdAt.toISOString(),
				expiresAt: new Date(createdAt.getTime() + options.expiresInMs).toISOString(),
			};
			this.storedBlobs.set(key, { metadata, content: bytes });

			return metadata;
		},
		getBlob: (key: string): Promise<PluginBlob | undefined> =>
			this.gated("storage", () => {
				assertStorageKey(key);

				return this.readLiveBlob(key);
			}),
		deleteBlob: (key: string): Promise<void> =>
			this.gated("storage", () => {
				assertStorageKey(key);
				this.storedBlobs.delete(key);
			}),
	};

	readonly markers = {
		list: (mediaFileId: string): Promise<MediaMarker[]> => this.gated("markers", () => this.listMarkers(mediaFileId)),
		set: (mediaFileId: string, markers: readonly CreateMediaMarker[]): Promise<MediaMarker[]> =>
			this.gated("markers", () => this.setMarkers(mediaFileId, markers)),
		clear: (mediaFileId: string): Promise<void> =>
			this.gated("markers", () => {
				this.clearMarkers(mediaFileId);
			}),
	};

	readonly definedPolicyRules: PluginPolicyRuleInput[] = [];
	/** Effective rules `getForProfile` returns, keyed by profile id; unknown profiles get an empty rule set. */
	readonly profilePolicyRules = new Map<string, EffectiveProfilePolicy["rules"]>();

	readonly profilePolicies: PluginProfilePolicies = {
		defineRule: (rule) => {
			this.useCapability("profilePolicy");
			this.definedPolicyRules.push(rule);

			return `plugin.${TEST_PLUGIN_ID}.${rule.key}`;
		},
		getForProfile: (profileId) =>
			this.gated("profilePolicy", () => ({ id: null, name: null, rules: { ...this.profilePolicyRules.get(profileId) } })),
	};

	readonly events = {
		on: <TEvent extends PluginEventName>(event: TEvent, handler: PluginEventHandler<TEvent>): void => {
			this.useCapability("eventHandler");
			const handlers = this.eventHandlers.get(event) ?? new Set<ErasedEventHandler>();
			handlers.add(handler);
			this.eventHandlers.set(event, handlers);
		},
	};

	readonly hooks = {
		beforeArtifactCreate: (handler: BeforeArtifactCreateHook): void => {
			this.useCapability("eventHandler");
			this.beforeArtifactCreateHooks.add(handler);
		},
		beforeMediaRecognition: (handler: BeforeMediaRecognitionHook): void => {
			this.useCapability("eventHandler");
			this.beforeMediaRecognitionHooks.add(handler);
		},
		beforeMetadataSave: (handler: BeforeMetadataSaveHook): void => {
			this.useCapability("eventHandler");
			this.beforeMetadataSaveHooks.add(handler);
		},
		beforeUserRegister: (handler: BeforeUserRegisterHook): void => {
			this.useCapability("eventHandler");
			this.beforeUserRegisterHooks.add(handler);
		},
		beforeUserLogin: (handler: BeforeUserLoginHook): void => {
			this.useCapability("eventHandler");
			// A read-only hook returns nothing; the adapter hands the same candidate back, so it is unchanged.
			this.beforeUserLoginHooks.add(async ({ candidate }) => {
				await handler({ candidate });

				return candidate;
			});
		},
		beforeUserCreate: (handler: BeforeUserCreateHook): void => {
			this.useCapability("eventHandler");
			this.beforeUserCreateHooks.add(handler);
		},
		beforeProfileCreate: (handler: BeforeProfileCreateHook): void => {
			this.useCapability("eventHandler");
			this.beforeProfileCreateHooks.add(handler);
		},
		beforeStreamInit: (handler: BeforeStreamInitHook): void => {
			this.useCapability("eventHandler");
			this.beforeStreamInitHooks.add(handler);
		},
		beforeSeek: (handler: BeforeSeekHook): void => {
			this.useCapability("eventHandler");
			this.beforeSeekHooks.add(handler);
		},
		beforeDownloadQueue: (handler: BeforeDownloadQueueHook): void => {
			this.useCapability("eventHandler");
			this.beforeDownloadQueueHooks.add(handler);
		},
		beforeNotificationCreate: (handler: BeforeNotificationCreateHook): void => {
			this.useCapability("eventHandler");
			this.beforeNotificationCreateHooks.add(handler);
		},
		beforeLibraryCreate: (handler: BeforeLibraryCreateHook): void => {
			this.useCapability("eventHandler");
			this.beforeLibraryCreateHooks.add(handler);
		},
		beforeSettingsUpdate: (handler: BeforeSettingsUpdateHook): void => {
			this.useCapability("eventHandler");
			this.beforeSettingsUpdateHooks.add(handler);
		},
	};

	constructor(config: PluginTestHostConfig = {}) {
		this.config = config;
		this.hookTimeoutMs = timeoutFromConfig(config.hookTimeoutMs, HOOK_TIMEOUT_MS);
		this.accessPolicyTimeoutMs = timeoutFromConfig(config.accessPolicyTimeoutMs, ACCESS_POLICY_TIMEOUT_MS);
		this.eventHandlerTimeoutMs = timeoutFromConfig(config.eventHandlerTimeoutMs, EVENT_HANDLER_TIMEOUT_MS);
		this.declaredCapabilities = config.declaredCapabilities === undefined ? null : new Set(config.declaredCapabilities);
		if (this.hasCapability("mediaWrite")) this.mediaWrite = unsupportedMediaWrite();
		if (this.hasCapability("metadataWrite")) this.metadataWrite = unsupportedMetadataWrite();
		if (this.hasCapability("historyRead")) this.history = this.createHistoryCapability();
		if (this.hasCapability("authProvider")) {
			this.authProviders = {
				register: (provider: PluginAuthProvider): Promise<void> => {
					this.useCapability("authProvider");
					this.registeredAuthProviders.push(provider);

					return Promise.resolve();
				},
			};
		}
		if (this.hasCapability("playbackAuthorize")) {
			this.playback = {
				authorize: (context) =>
					this.gated("playbackAuthorize", () => {
						this.playbackAuthorizations.push({ sessionId: context.sessionId, allowed: true });

						return { allowed: true };
					}),
				terminate: (sessionId, reason) =>
					this.gated("playbackAuthorize", () => {
						this.playbackTerminations.push({ sessionId, reason });

						return false;
					}),
			};
		}
	}

	private createHistoryCapability(): PluginHistory {
		const read = async (options: {
			profileId?: string | undefined;
			limit?: number | undefined;
			offset?: number | undefined;
			since?: string | undefined;
		}): Promise<PluginHistoryEntry[]> =>
			await this.gated("historyRead", () => {
				const offset = options.offset ?? 0;
				const end = options.limit === undefined ? undefined : offset + options.limit;
				const since = options.since === undefined ? undefined : new Date(options.since).getTime();

				return this.historyEntries
					.filter((entry) => options.profileId === undefined || entry.profileId === options.profileId)
					.filter((entry) => since === undefined || new Date(entry.watchedAt).getTime() >= since)
					.slice(offset, end)
					.map((entry) => structuredClone(entry));
			});
		const stats = async (options?: { profileId?: string | undefined }): Promise<PluginHistoryStats> =>
			await this.gated("historyRead", () => {
				const counts = new Map<string, number>();
				let totalWatchTime = 0;
				let completedCount = 0;
				for (const entry of this.historyEntries) {
					if (options?.profileId !== undefined && entry.profileId !== options.profileId) continue;
					totalWatchTime += entry.position ?? 0;
					if (entry.completed) completedCount += 1;
					counts.set(entry.metadataId, (counts.get(entry.metadataId) ?? 0) + 1);
				}
				const topMetadataIds = [...counts.entries()]
					.toSorted((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
					.slice(0, 5)
					.map(([metadataId, count]) => ({ metadataId, count }));

				return { totalWatchTime, completedCount, topMetadataIds, topGenres: [] };
			});

		return { read, stats };
	}

	/** Mirrors the production scope: a declared set gates every host capability. */
	useCapability(capability: PluginCapabilityName): void {
		if (this.declaredCapabilities && !this.declaredCapabilities.has(capability)) {
			fail("validation", "plugin.capability_undeclared", `Plugin uses capability '${capability}' that is missing from plugin.json`, {
				capability,
			});
		}
	}

	hasCapability(capability: PluginCapabilityName): boolean {
		return this.declaredCapabilities?.has(capability) ?? false;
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
		const handlers = this.eventHandlers.get(event);
		if (!handlers || handlers.size === 0) return;

		const payload = createPluginEventPayload(input);
		await mapConcurrent([...handlers], EVENT_CONCURRENCY, async (handler) => {
			try {
				await withTimeout(async () => {
					await Reflect.apply(handler, undefined, [payload]);
				}, this.eventHandlerTimeoutMs);
			} catch (error) {
				this.logger.error(`Plugin event handler for "${event}" failed`, toError(error));
			}
		});
	}

	/** Test driver: resolves one registered route, validates the request and runs its handler. */
	async callRoute(method: PluginHttpMethod, path: string, request: PluginTestHostRouteRequest = {}): Promise<PluginTestHostRouteResponse> {
		const resolved = this.resolveRoute(method, path);
		if (!resolved) {
			fail("not_found", "plugin.route_not_found", `Plugin route ${method} ${path} is not registered`, { method, path });
		}
		const { route } = resolved;
		const access = route.access ?? "user";
		const isPublic = access === "public";
		// Public routes do not see a caller identity even when a session is present.
		const user = isPublic ? { id: "", role: "public" } : (request.user ?? { id: "test-user", role: "user" });
		if (!isPublic && (!user.id || (access === "admin" && user.role !== "admin"))) {
			fail("forbidden", "plugin.route_forbidden", `Plugin route ${method} ${path} requires ${access} access`, {
				access,
				method,
				path,
			});
		}
		const params: Record<string, string> = { ...request.params, ...resolved.params };
		const query: Readonly<Record<string, string>> = request.query ?? {};
		this.assertRoutePart(route, "params", params);
		this.assertRoutePart(route, "query", query);
		let body = request.body;
		if (route.body) {
			try {
				body = Value.Parse(route.body, body);
			} catch (cause) {
				fail("validation", "plugin.route_request_invalid", "Plugin HTTP body did not match its schema", toError(cause), {
					part: "body",
				});
			}
		}
		const response = await route.handler({
			params,
			query,
			body,
			headers: request.headers,
			rawBody: request.rawBody,
			isPublic,
			user,
		});
		if (!isPluginHttpResponse(response)) {
			fail("validation", "plugin.route_response_invalid", "Plugin HTTP route must return a response object");
		}
		// Streams are not buffered or schema-checked; only a buffered body is.
		if (route.response && response.stream === undefined && !Value.Check(route.response, response.body)) {
			fail("validation", "plugin.route_response_schema", "Plugin HTTP response did not match its schema", { method, path });
		}

		return {
			status: response.status ?? 200,
			headers: response.headers ?? {},
			body: response.body,
			...(response.stream === undefined ? {} : { stream: response.stream }),
		};
	}

	/** Test driver: runs a registered job handler with a production-shaped context. */
	async runJob(name: string, data: unknown, options?: PluginTestHostJobOptions): Promise<unknown> {
		const job = this.registeredJobs.find((candidate) => candidate.name === name);
		if (!job) fail("not_found", "plugin.job_not_found", `Plugin job "${name}" is not registered`, { job: name });
		const taskId = `test-job-${++this.jobRunCount}`;
		const controller = new AbortController();
		const context: PluginJobContext = {
			taskId,
			name,
			data,
			attempt: 1,
			signal: controller.signal,
			logger: this.logger,
			updateProgress: (percent: number): Promise<void> => {
				this.jobProgress.push({ name, taskId, percent });
				return Promise.resolve();
			},
			...(options?.operationId === undefined ? {} : { operationId: options.operationId }),
		};

		return await job.handler(context);
	}

	/** Test driver: runs a registered scheduled task's handler. */
	async runTask(id: string): Promise<string | undefined> {
		const task = this.registeredTasks.find((candidate) => candidate.id === id);
		if (!task) fail("not_found", "plugin.task_not_found", `Plugin scheduled task "${id}" is not registered`, { task: id });

		return await task.run();
	}

	private resolveRoute(method: PluginHttpMethod, path: string): { route: PluginHttpRoute; params: Record<string, string> } | undefined {
		const segments = path.split("/").filter(Boolean);
		for (const route of this.registeredRoutes) {
			if (route.method !== method) continue;
			const routeSegments = route.path.split("/").filter(Boolean);
			if (routeSegments.length !== segments.length) continue;
			const params: Record<string, string> = {};
			let matched = true;
			for (const [index, segment] of routeSegments.entries()) {
				const value = segments[index];
				if (value === undefined) {
					matched = false;
					break;
				}
				if (segment.startsWith(":")) params[segment.slice(1)] = value;
				else if (segment !== value) {
					matched = false;
					break;
				}
			}
			if (matched) return { route, params };
		}

		return undefined;
	}

	private assertRoutePart(route: PluginHttpRoute, part: "params" | "query", value: unknown): void {
		const schema = part === "params" ? route.params : route.query;
		if (schema && !Value.Check(schema, value)) {
			fail("validation", "plugin.route_request_invalid", `Plugin HTTP ${part} did not match its schema`, { part });
		}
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

	setMetadataItem(metadata: MetadataItem): void {
		this.metadataItems.set(metadata.id, metadata);
	}

	/** Seeds per-profile viewings so discovery plugins can be exercised against history. */
	setHistoryEntries(entries: readonly PluginHistoryEntry[]): void {
		this.historyEntries.splice(0, this.historyEntries.length, ...entries.map((entry) => structuredClone(entry)));
	}

	/** Seeds markers owned by the user or another plugin so scoping can be tested. */
	setExistingMarkers(mediaFileId: string, markers: readonly MediaMarker[]): void {
		this.storedMarkers.set(
			mediaFileId,
			markers.map((marker) => structuredClone(marker)),
		);
	}

	private findAvailability(providerId: string, externalId: string, type: ProviderMediaType): MetadataAvailability | null {
		for (const metadata of this.metadataItems.values()) {
			if (metadata.type !== type) continue;

			const matches = metadata.externalIds.some(
				(identity) => identity.providerId === providerId && identity.entityType === type && identity.externalId === externalId,
			);
			if (!matches) continue;

			const fileCount = [...this.mediaFiles.values()].filter((file) => file.metadataId === metadata.id).length;

			return { externalId, metadataId: metadata.id, title: metadata.title, type, hasFiles: fileCount > 0, fileCount };
		}

		return null;
	}

	/** Test driver: every marker on the file, including user and other-plugin markers. */
	getAllMarkers(mediaFileId: string): MediaMarker[] {
		return structuredClone(this.storedMarkers.get(mediaFileId) ?? []);
	}

	getArtifactContent(artifactId: string): Uint8Array | undefined {
		const content = this.artifactContents.get(artifactId);

		return content ? new Uint8Array(content) : undefined;
	}

	private listMarkers(mediaFileId: string): MediaMarker[] {
		return (this.storedMarkers.get(mediaFileId) ?? [])
			.filter((marker) => marker.pluginId === TEST_PLUGIN_ID)
			.toSorted((left, right) => left.startSeconds - right.startSeconds)
			.map((marker) => structuredClone(marker));
	}

	private setMarkers(mediaFileId: string, markers: readonly CreateMediaMarker[]): MediaMarker[] {
		this.assertKnownMediaFile(mediaFileId);
		const now = new Date().toISOString();
		const saved: MediaMarker[] = markers
			.map((marker) => {
				if (marker.startSeconds < 0 || marker.endSeconds < marker.startSeconds) {
					fail("validation", "plugin.marker_invalid_range", "A marker needs 0 <= startSeconds <= endSeconds");
				}

				return {
					id: crypto.randomUUID(),
					mediaFileId,
					type: marker.type,
					startSeconds: marker.startSeconds,
					endSeconds: marker.endSeconds,
					label: marker.label ?? null,
					source: marker.source ?? "plugin",
					pluginId: marker.pluginId ?? TEST_PLUGIN_ID,
					createdAt: now,
					updatedAt: now,
				};
			})
			.toSorted((left, right) => left.startSeconds - right.startSeconds);
		const others = (this.storedMarkers.get(mediaFileId) ?? []).filter((marker) => marker.pluginId !== TEST_PLUGIN_ID);
		this.storedMarkers.set(mediaFileId, [...others, ...saved]);
		detach(this.emit("media.markers.updated", { mediaFileId, markerCount: saved.length }));

		return structuredClone(saved);
	}

	private clearMarkers(mediaFileId: string): void {
		this.assertKnownMediaFile(mediaFileId);
		const others = (this.storedMarkers.get(mediaFileId) ?? []).filter((marker) => marker.pluginId !== TEST_PLUGIN_ID);
		this.storedMarkers.set(mediaFileId, others);
		detach(this.emit("media.markers.updated", { mediaFileId, markerCount: 0 }));
	}

	private assertKnownMediaFile(mediaFileId: string, code = "media_file.not_found"): void {
		if (!this.mediaFiles.has(mediaFileId)) {
			fail("not_found", code, `Media file "${mediaFileId}" does not exist`);
		}
	}

	private readStoredValue(key: string): unknown {
		const serialized = this.storedValues.get(key);
		if (serialized === undefined) return undefined;

		try {
			const parsed: unknown = JSON.parse(serialized);
			return parsed;
		} catch (cause) {
			throw new PluginTestHostError("internal", "plugin.storage_corrupt", `Stored value for "${key}" is corrupt`, toError(cause));
		}
	}

	private setStoredValue(key: string, value: unknown): void {
		assertStorageKey(key);
		let serialized: string | undefined;
		try {
			serialized = JSON.stringify(value) as string | undefined;
		} catch (cause) {
			fail("validation", "plugin.storage.invalid_value", "Plugin storage value must be JSON-serializable", toError(cause));
		}
		if (serialized === undefined) fail("validation", "plugin.storage.invalid_value", "Plugin storage value must be JSON-serializable");
		if (new TextEncoder().encode(serialized).byteLength > MAX_STORAGE_VALUE_BYTES) {
			fail("validation", "plugin.storage.value_too_large", `Plugin storage value must not exceed ${MAX_STORAGE_VALUE_BYTES} bytes`);
		}
		this.storedValues.set(key, serialized);
	}

	/** Serializes read-modify-write per key so concurrent updates cannot lose a write. */
	private async runExclusive<T>(key: string, task: () => Promise<T>): Promise<T> {
		const previous = this.storageLocks.get(key) ?? Promise.resolve();
		let release!: () => void;
		const current = new Promise<void>((resolve) => {
			release = resolve;
		});
		this.storageLocks.set(key, current);
		await previous;
		try {
			return await task();
		} finally {
			release();
			if (this.storageLocks.get(key) === current) this.storageLocks.delete(key);
		}
	}

	private purgeExpiredBlobs(): void {
		const now = new Date();
		for (const [key, stored] of this.storedBlobs) {
			if (new Date(stored.metadata.expiresAt) <= now) this.storedBlobs.delete(key);
		}
	}

	private readLiveBlob(key: string): PluginBlob | undefined {
		const stored = this.storedBlobs.get(key);
		if (!stored || new Date(stored.metadata.expiresAt) <= new Date()) {
			this.storedBlobs.delete(key);

			return undefined;
		}

		const content = new Uint8Array(stored.content.byteLength);
		content.set(stored.content);

		return { ...stored.metadata, content: new Blob([content], { type: stored.metadata.contentType }) };
	}

	private async runHook<TCandidate>(name: string, hooks: ReadonlySet<Hook<TCandidate>>, candidate: TCandidate): Promise<TCandidate> {
		let transformed = candidate;
		for (const hook of hooks) {
			const frozen = deepFreeze(structuredClone(transformed));
			try {
				const result = await withTimeout(() => hook({ candidate: frozen }), this.hookTimeoutMs);
				if (result !== undefined) transformed = result;
			} catch (error) {
				if (error instanceof PluginHookRejection) {
					throw new PluginTestHostError("forbidden", "plugin.hook_rejected", error.message, error, {
						hook: name,
						plugin: TEST_PLUGIN_ID,
					});
				}
				// Production logs a failing or hanging hook and lets the next one run.
				this.logger.error(`Plugin ${name} hook failed`, toError(error));
			}
		}

		return transformed;
	}

	runBeforeMetadataSave(candidate: MetadataCandidate): Promise<MetadataCandidate> {
		return this.runHook("beforeMetadataSave", this.beforeMetadataSaveHooks, candidate);
	}

	runBeforeMediaRecognition(candidate: MediaRecognitionCandidate): Promise<MediaRecognitionCandidate> {
		return this.runHook("beforeMediaRecognition", this.beforeMediaRecognitionHooks, candidate);
	}

	runBeforeArtifactCreate(candidate: ArtifactCreationCandidate): Promise<ArtifactCreationCandidate> {
		return this.runHook("beforeArtifactCreate", this.beforeArtifactCreateHooks, candidate);
	}

	runBeforeUserRegister(candidate: UserRegistrationCandidate): Promise<UserRegistrationCandidate> {
		return this.runHook("beforeUserRegister", this.beforeUserRegisterHooks, candidate);
	}

	runBeforeUserLogin(candidate: UserLoginCandidate): Promise<UserLoginCandidate> {
		return this.runHook("beforeUserLogin", this.beforeUserLoginHooks, candidate);
	}

	runBeforeUserCreate(candidate: UserCreationCandidate): Promise<UserCreationCandidate> {
		return this.runHook("beforeUserCreate", this.beforeUserCreateHooks, candidate);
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

	runBeforeLibraryCreate(candidate: LibraryCreationCandidate): Promise<LibraryCreationCandidate> {
		return this.runHook("beforeLibraryCreate", this.beforeLibraryCreateHooks, candidate);
	}

	runBeforeSettingsUpdate(candidate: SettingsUpdateCandidate): Promise<SettingsUpdateCandidate> {
		return this.runHook("beforeSettingsUpdate", this.beforeSettingsUpdateHooks, candidate);
	}

	/** First denial wins; a throwing or slow policy fails closed, as it does in production. */
	async checkAccess(context: PluginAccessContext): Promise<PluginAccessDenial | undefined> {
		const frozen = Object.freeze({ ...context });
		for (const policy of this.registeredAccessPolicies) {
			let denial: PluginAccessDenial | undefined;
			try {
				denial = await withTimeout(() => policy.beforeAccess(frozen), this.accessPolicyTimeoutMs);
			} catch {
				return { allowed: false, code: "PLUGIN_ACCESS_UNAVAILABLE", message: "Access could not be verified" };
			}
			if (denial) return denial;
		}

		return undefined;
	}
}

function assertStorageKey(key: string): void {
	if (!STORAGE_KEY_PATTERN.test(key) || key.length > MAX_STORAGE_KEY_LENGTH) {
		fail("validation", "plugin.storage.invalid_key", "Storage keys may contain letters, digits, dot, underscore and dash (max 128)");
	}
}

function toError(value: unknown): Error {
	return value instanceof Error ? value : new Error(String(value));
}

export function createPluginTestHost(config: PluginTestHostConfig = {}): PluginTestHost {
	return new PluginTestHost(config);
}

function createTestLogger(): Logger {
	const logger: Logger = {
		trace: noop,
		debug: noop,
		info: noop,
		warn: noop,
		error: noop,
		fatal: noop,
		child: () => logger,
		time: () => noop,
	};

	return logger;
}
