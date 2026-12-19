/**
 * Plugin runtime limits shared by the server and the in-memory test host.
 * The host can only be a faithful stand-in if both read the same numbers.
 */
export const PLUGIN_STORAGE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const PLUGIN_MAX_STORAGE_KEY_LENGTH = 128;
export const PLUGIN_MAX_STORAGE_VALUE_BYTES = 64 * 1024;
/** Maximum stored keys per plugin: creating one more key is refused and `list` returns at most this many. */
export const PLUGIN_MAX_STORAGE_KEYS = 10_000;

export const PLUGIN_MAX_BLOB_BYTES = 20 * 1024 * 1024;
export const PLUGIN_MAX_BLOB_TOTAL_BYTES = 100 * 1024 * 1024;
export const PLUGIN_MAX_BLOB_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const PLUGIN_MAX_CONTENT_TYPE_LENGTH = 255;

export const PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES: readonly string[] = [
	"text/vtt",
	"text/plain",
	"application/json",
	"image/webp",
	"image/png",
	"image/jpeg",
];
export const PLUGIN_MAX_ARTIFACT_BYTES = 100 * 1024 * 1024;
export const PLUGIN_MAX_ARTIFACT_TOTAL_BYTES = 512 * 1024 * 1024;

/** Bounds of one plugin's realtime rooms; the server host and the test host enforce the same numbers. */
export const PLUGIN_ROOM_MAX_PER_PLUGIN = 64;
export const PLUGIN_ROOM_MAX_MEMBERS = 64;
export const PLUGIN_ROOM_MAX_MESSAGE_BYTES = 32 * 1024;
export const PLUGIN_ROOM_MESSAGES_PER_MINUTE = 120;
export const PLUGIN_ROOM_TTL_MS = 12 * 60 * 60 * 1000;

/** Bounds of one `history.read` page; the server host and the test host enforce the same numbers. */
export const PLUGIN_HISTORY_DEFAULT_LIMIT = 100;
export const PLUGIN_HISTORY_MAX_LIMIT = 5000;

/** Bounds of one `metadata.list` page; the server host and the test host enforce the same numbers. */
export const PLUGIN_METADATA_DEFAULT_LIMIT = 50;
export const PLUGIN_METADATA_MAX_LIMIT = 200;

/**
 * Bounds of one `media.listAllMediaFiles` page, default included: the server
 * host and the test host enforce the same numbers, and the default equals the
 * maximum (an unpaged call returns up to one full bounded page, not the whole
 * library beyond the cap).
 */
export const PLUGIN_MEDIA_DEFAULT_LIMIT = 10_000;
export const PLUGIN_MEDIA_MAX_LIMIT = 10_000;

/**
 * The one offset/limit normalization both catalog listings share, matching the
 * server host exactly: an absent or NaN limit reads as `defaultLimit`, the
 * limit is truncated toward zero and clamped into `1..maxLimit` (so `0` still
 * returns one row), and a non-finite or negative offset reads as `0` after
 * truncation toward zero.
 */
export function clampPluginPageOptions(
	options: { limit?: number | undefined; offset?: number | undefined } | undefined,
	bounds: { defaultLimit: number; maxLimit: number },
): { limit: number; offset: number } {
	const requestedLimit = options?.limit ?? bounds.defaultLimit;
	const limit = Math.min(Math.max(Math.trunc(Number.isNaN(requestedLimit) ? bounds.defaultLimit : requestedLimit), 1), bounds.maxLimit);
	const requestedOffset = options?.offset ?? 0;
	const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.trunc(requestedOffset)) : 0;

	return { limit, offset };
}

/**
 * Registration caps per plugin scope — how many providers, subtitle
 * providers, analyzers, scheduled tasks, jobs and HTTP routes one plugin may
 * register. The server counts them against its `plugins.registration`
 * config; the test host enforces the same numbers with the same refusal
 * codes (`plugin.registration_limit.*`).
 */
export const PLUGIN_MAX_PROVIDERS = 128;
export const PLUGIN_MAX_SUBTITLE_PROVIDERS = 128;
export const PLUGIN_MAX_MEDIA_ANALYZERS = 128;
export const PLUGIN_MAX_SCHEDULED_TASKS = 32;
export const PLUGIN_MAX_JOBS = 32;
export const PLUGIN_MAX_HTTP_ROUTES = 64;

/**
 * Operation handlers one phase of one operation may carry across all plugins.
 * The server bus and the test host enforce the same cap
 * (`plugin.operation_limit`); one plugin may contribute only once per phase
 * (`plugin.operation_duplicate`, checked first).
 */
export const PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE = 16;

/** The server's plugin-job retry cap: attempts clamp into `1..PLUGIN_MAX_JOB_ATTEMPTS` at registration and enqueue. */
export const PLUGIN_MAX_JOB_ATTEMPTS = 25;
/** The server worker retry-delay ceiling (one day): fixed and exponential backoffs never wait longer than this. */
export const PLUGIN_MAX_JOB_RETRY_DELAY_MS = 86_400_000;
/** Absolute cap on a plugin-declared job timeout (24h): a job must not stall a worker slot forever. */
export const PLUGIN_MAX_JOB_TIMEOUT_MS = 24 * 60 * 60 * 1000;

/**
 * Server notification types a plugin may not mint (ops and security notices
 * must reach an administrator whatever the user opted out of), plus the
 * prefixes reserved for security and authentication types. Shared by the
 * server notification policy and the test host so both refuse the same types.
 */
export const PLUGIN_RESERVED_NOTIFICATION_TYPES = [
	"update_failed",
	"worker_failed",
	"resource_alert",
	"backup_verification_failed",
	"backup_stale",
	"notification_channel_failed",
] as const;

export const PLUGIN_RESERVED_NOTIFICATION_TYPE_SET: ReadonlySet<string> = new Set(PLUGIN_RESERVED_NOTIFICATION_TYPES);
export const PLUGIN_RESERVED_NOTIFICATION_PREFIXES = ["security", "auth"] as const;

export function isReservedPluginNotificationType(type: string): boolean {
	return PLUGIN_RESERVED_NOTIFICATION_PREFIXES.some((prefix) => type.startsWith(prefix)) || PLUGIN_RESERVED_NOTIFICATION_TYPE_SET.has(type);
}

/**
 * Bounds of one ffmpeg frame/sprite extraction request. The server capability
 * and the test host validate against the same numbers
 * (`plugin/validation.ts`); the server must not keep its own copy.
 */
export const PLUGIN_FFMPEG_MIN_FRAME_DIMENSION = 64;
export const PLUGIN_FFMPEG_MAX_FRAME_DIMENSION = 3840;
export const PLUGIN_FFMPEG_MAX_SPRITE_FRAMES = 100;
export const PLUGIN_FFMPEG_MAX_SPRITE_WIDTH = 1920;
export const PLUGIN_FFMPEG_MAX_SPRITE_HEIGHT = 1080;
export const PLUGIN_FFMPEG_MAX_SPRITE_PIXELS = 16_000_000;

/**
 * Registration bounds of one plugin auth provider. The server bus and the
 * test host validate against the same numbers (`plugin/validation.ts`); the
 * server must not keep its own copy.
 */
export const PLUGIN_AUTH_PROVIDER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const PLUGIN_AUTH_PROVIDER_METHOD_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
export const PLUGIN_AUTH_PROVIDER_MAX_METHOD_ID_LENGTH = 64;
export const PLUGIN_AUTH_PROVIDER_MAX_DISPLAY_NAME_LENGTH = 200;
export const PLUGIN_AUTH_PROVIDER_MAX_METHODS = 8;
export const PLUGIN_AUTH_PROVIDER_MAX_FIELD_LENGTH = 512;

/**
 * Bounds of one plugin profile-policy rule. The server registry and the test
 * host validate a rule's default against the same numbers
 * (`plugin/validation.ts`); neither side keeps its own copy.
 */
export const PLUGIN_PROFILE_POLICY_RULE_MAX_STRING_LENGTH = 200;
export const PLUGIN_PROFILE_POLICY_RULE_MAX_ARRAY_ITEMS = 500;
export const PLUGIN_PROFILE_POLICY_RULE_MAX_LABEL_LENGTH = 120;
export const PLUGIN_PROFILE_POLICY_RULE_MAX_DESCRIPTION_LENGTH = 500;

export const PLUGIN_HOOK_TIMEOUT_MS = 5_000;
export const PLUGIN_ACCESS_POLICY_TIMEOUT_MS = 1_000;
export const PLUGIN_EVENT_HANDLER_TIMEOUT_MS = 5_000;
export const PLUGIN_ROUTE_TIMEOUT_MS = 30_000;
export const PLUGIN_EVENT_CONCURRENCY = 8;

/**
 * Single source of truth for the plugin capability vocabulary.
 *
 * Capabilities are the only access gate a plugin declares. Every host method a
 * plugin touches asserts the matching capability at runtime (fail-fast), so the
 * server never needs a separate permission list and the vocabulary can never
 * drift between the SDK, the manifest validator and the registry.
 */
export const PLUGIN_CAPABILITIES = [
	"metadataProvider",
	"providerAccess",
	"subtitleProvider",
	"mediaAnalyzer",
	"mediaRead",
	"mediaWrite",
	"metadataRead",
	"metadataWrite",
	// Read the acting profile's watch history for recommendation plugins.
	"historyRead",
	"artifactsRead",
	"artifactsWrite",
	"ffmpegRun",
	"markers",
	"jobs",
	"eventHandler",
	// Room primitive for watch-together plugins, separate from arbitrary event sends.
	"realtimeRooms",
	"storage",
	"httpRoute",
	// Unauthenticated inbound routes. Kept separate so granting `httpRoute`
	// never silently exposes a plugin to anonymous callers.
	"httpPublicRoute",
	"accessPolicy",
	"notification",
	"notificationChannel",
	"httpFetch",
	"playbackAuthorize",
	"authProvider",
	"searchHooks",
	// Before/around/after hooks on discovery ranking operations.
	"discoveryHooks",
	// In-process plugin-to-plugin services; trusted code, never a sandbox.
	"pluginService",
	// Define profile policy rules and read a profile's effective policy.
	"profilePolicy",
] as const;

export type PluginCapabilityName = (typeof PLUGIN_CAPABILITIES)[number];

/**
 * Versioning metadata for one plugin-vocabulary value. `since` is the SDK
 * version that introduced `value`; `deprecated` and `removedIn` are set only
 * when the value is deprecated or scheduled for removal, so consumers can
 * warn or refuse before the removing release instead of discovering the
 * break at upgrade time.
 */
export interface PluginVersionRecord<TValue> {
	readonly value: TValue;
	/** SDK version that introduced `value`. */
	readonly since: string;
	/** SDK version that deprecated `value`, when deprecated. */
	readonly deprecated?: string | undefined;
	/** SDK version scheduled to remove `value`, when a removal is scheduled. */
	readonly removedIn?: string | undefined;
}

/**
 * Manifest contract versions in introduction order. This record list is the
 * single source for the manifest `apiVersion` type, the generated plugin
 * contract and the grant-view schema: add a version here only.
 */
export const PLUGIN_MANIFEST_API_VERSION_RECORDS = [
	{ value: 1, since: "1.0.0" },
	{ value: 2, since: "1.4.0" },
] as const satisfies ReadonlyArray<PluginVersionRecord<number>>;

export type PluginManifestApiVersion = (typeof PLUGIN_MANIFEST_API_VERSION_RECORDS)[number]["value"];

/** Every manifest contract version, derived from {@link PLUGIN_MANIFEST_API_VERSION_RECORDS}. */
export const PLUGIN_MANIFEST_API_VERSIONS: readonly PluginManifestApiVersion[] = PLUGIN_MANIFEST_API_VERSION_RECORDS.map(
	(record) => record.value,
);

/** Every manifest contract version as a set, derived from {@link PLUGIN_MANIFEST_API_VERSION_RECORDS}. */
export const PLUGIN_MANIFEST_API_VERSION_SET: ReadonlySet<number> = new Set(PLUGIN_MANIFEST_API_VERSIONS);

/** Whether `value` is a declared manifest contract version from {@link PLUGIN_MANIFEST_API_VERSION_RECORDS}. */
export function isPluginManifestApiVersion(value: unknown): value is PluginManifestApiVersion {
	return typeof value === "number" && PLUGIN_MANIFEST_API_VERSION_SET.has(value);
}

/**
 * First manifest version that requires a permission entry for every declared
 * capability and, in the test host, grants nothing by default instead of the
 * legacy auto-grant. Later versions inherit the requirement; change it here
 * only, next to {@link PLUGIN_MANIFEST_API_VERSION_RECORDS}.
 */
export const PLUGIN_MANIFEST_PERMISSION_COVERAGE_FIRST_VERSION: PluginManifestApiVersion = 2;

/**
 * Whether a manifest at `value` must carry a permission entry for every
 * declared capability. Only a declared version qualifies, so an unsupported
 * or non-numeric version never cascades into coverage issues.
 */
export function pluginManifestVersionRequiresPermissionCoverage(value: unknown): boolean {
	return isPluginManifestApiVersion(value) && value >= PLUGIN_MANIFEST_PERMISSION_COVERAGE_FIRST_VERSION;
}
