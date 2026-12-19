import type { ApiKeyScope } from "../common/api-keys";
import type { LogLevel } from "../common/logger";
import type { PluginManifestApiVersion } from "../common/plugin-runtime-limits";
import type { PluginConfig } from "../plugin/config";
import type { PluginHttpStream, PluginHttpUser } from "../plugin/http";
import type { PluginOperationPhase } from "../plugin/manifest";
import type { PluginPlaybackAuthorizationContext, PluginPlaybackAuthorizationResult } from "../plugin/media-write";
import type { PluginOperationId } from "../plugin/operations";
import type { PluginRoomMessage } from "../plugin/realtime";
import type { BackoffType, PluginEnqueueOptions } from "../plugin/types";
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

/**
 * The manifest facts the test host derives its defaults from. A full
 * `PluginManifest` is assignable to this shape; of the quotas, `storageBytes`
 * and `httpRequestsPerMinute` are read, as are the declared HTTP `hosts`.
 * Omitted `httpRequestsPerMinute` defaults to 60 requests per minute like the
 * server, while omitted `storageBytes` leaves storage unbounded.
 */
export interface PluginTestHostManifestOptions {
	/** Manifest contract version the plugin was written against, exposed as `host.apiVersion`. */
	apiVersion?: PluginManifestApiVersion | undefined;
	/** Capabilities the plugin declares in `plugin.json`; they gate host methods exactly like the deprecated flat `declaredCapabilities` and are what `host.capabilities` reports. */
	capabilities?: readonly PluginCapabilityName[] | undefined;
	/** Outbound HTTP host grants, with the server's matching (a grant covers its subdomains; a written scheme/port must match). */
	hosts?: readonly string[] | undefined;
	quotas?: { storageBytes?: number | undefined; httpRequestsPerMinute?: number | undefined } | undefined;
}

/** Per-call budgets and quotas of the test host; see the flat deprecated aliases for the meaning of each field. */
export interface PluginTestHostLimits {
	/** Budget for one hook run, in milliseconds; defaults to `PLUGIN_HOOK_TIMEOUT_MS`. */
	hookTimeoutMs?: number | undefined;
	/** Budget for one access-policy check and, like production, one programmed playback authorization, in milliseconds; defaults to `PLUGIN_ACCESS_POLICY_TIMEOUT_MS`. */
	accessPolicyTimeoutMs?: number | undefined;
	/** Budget for one event-handler run, in milliseconds; defaults to `PLUGIN_EVENT_HANDLER_TIMEOUT_MS`. */
	eventHandlerTimeoutMs?: number | undefined;
	/**
	 * Budget for one test-driver `runJob` or `runTask`, in milliseconds: on
	 * expiry the job's signal aborts (jobs) and the run rejects with
	 * `plugin.job_timeout` (params `{ job }`/`{ task }`). Defaults to 300000,
	 * the production worker default; a job definition's own `timeoutMs` wins
	 * when it sets one.
	 */
	jobTimeoutMs?: number | undefined;
	/**
	 * Budget for one test-driver `callRoute` handler run, in milliseconds: a
	 * handler that never settles rejects with `plugin.timeout` instead of
	 * hanging the test. Defaults to 30000, the production route timeout.
	 */
	routeTimeoutMs?: number | undefined;
	/**
	 * Combined key-value and blob budget in bytes, mirroring the manifest's
	 * `quotas.storageBytes`: a write that would pass it rejects with
	 * `plugin.storage_quota_exceeded`. Omitted means unbounded, as in production.
	 */
	storageQuotaBytes?: number | undefined;
	/** Stored notifications per day before `plugin.notifications.rate_limited`; defaults to the server's 100. A muted notification spends no slot. */
	notificationsPerDay?: number | undefined;
}

/**
 * Closed options of `createPluginTestHost`: plugin configuration and host
 * options are separate, so a typo'd host option is a type error instead of
 * silently landing in `host.config` and leaving the host permissive.
 *
 * When a field is set both in its canonical (nested) form and as a deprecated
 * flat alias, the canonical form wins; an explicitly set canonical value
 * (including `capabilities: { declared: [] }`) wins over the flat alias and
 * over the manifest-derived value.
 *
 * @typeParam Config - The plugin's parsed configuration shape; `host.config`
 *   is exactly `options.config` (or `{}` when omitted).
 */
export interface PluginTestHostOptions<Config extends PluginConfig = PluginConfig> {
	/** The plugin's own configuration, exposed as `host.config` and handed to providers at registration. Host options never land here. */
	config?: Config | undefined;
	/** Manifest facts to derive defaults from (declared capabilities, `apiVersion`, HTTP and storage quotas), each overridable explicitly. */
	manifest?: PluginTestHostManifestOptions | undefined;
	/**
	 * Declared/granted capabilities, following the server's consent model:
	 * an undeclared capability refuses with `plugin.capability_undeclared`, a
	 * declared-but-not-granted one with `plugin.capability_not_granted`.
	 * Only `declared` is reported through `host.capabilities`; `granted` is
	 * enforced per host slot and never widens the reported feature set.
	 * Opting in is explicit — setting `granted` or `legacyGrant` (or a v2
	 * manifest, see the constructor) turns grant enforcement on; without
	 * either, the host keeps its permissive legacy behavior (declared gates
	 * only, and no declared set at all allows everything).
	 */
	capabilities?:
		| {
				declared?: readonly PluginCapabilityName[] | undefined;
				/** Capabilities an administrator granted; defaults to none when grant enforcement is on. */
				granted?: readonly PluginCapabilityName[] | undefined;
				/** Legacy v1 auto-grant: every declared capability is usable, as on the server for `apiVersion: 1`. */
				legacyGrant?: boolean | undefined;
		  }
		| undefined;
	http?:
		| {
				responders?: readonly PluginTestHostHttpResponder[] | undefined;
				/**
				 * Declared outbound hosts (server matching). When set — including
				 * `[]`, which grants nothing — a fetch outside the list refuses with
				 * `plugin.http.host_not_declared`. Unset derives from the manifest
				 * (a v2 manifest without hosts grants none, a v1/omitted one is
				 * unrestricted); with no manifest at all fetches stay unrestricted.
				 */
				hosts?: readonly string[] | undefined;
				/** Outbound requests per fixed one-minute window before `plugin.http.rate_limited`; wins over the manifest quota and defaults to 60 when neither is set. */
				requestsPerMinute?: number | undefined;
		  }
		| undefined;
	/**
	 * Programmed outcomes for the `playbackAuthorize` capability; unset fields
	 * keep the defaults (authorize allows, terminate reports `false`). See
	 * {@link PluginTestHostPlaybackOptions}.
	 */
	playback?: PluginTestHostPlaybackOptions | undefined;
	/** Clock for room expiry, blob expiry and rate windows, in milliseconds since the epoch; defaults to `Date.now`. */
	now?: (() => number) | undefined;
	/**
	 * Whether the caller's active profile locks admin access, mirroring the
	 * server's admin-profile policy: on `admin` routes, after the read-only
	 * API-key and role gates pass, `callRoute` refuses a restricted profile
	 * with `auth.admin_profile_restricted`. Receives the caller's
	 * `profileId` (`undefined` when none is active, which production reads as
	 * unrestricted); unset means no profile is restricted.
	 */
	isAdminProfileRestricted?: PluginTestHostAdminProfileRestrictedResolver | undefined;
	limits?: PluginTestHostLimits | undefined;
	/**
	 * Manifest contract version the plugin was written against, exposed as
	 * `host.apiVersion` and used for the v2 grant defaults; defaults to the
	 * first version in `PLUGIN_MANIFEST_API_VERSIONS` when neither this nor the
	 * manifest sets it, matching an omitted manifest `apiVersion`.
	 */
	apiVersion?: PluginManifestApiVersion | undefined;

	/** Deprecated alias for `capabilities: { declared }` (or `manifest.capabilities`); kept for compatibility. */
	declaredCapabilities?: readonly PluginCapabilityName[] | undefined;
	/**
	 * Deprecated alias for `http: { responders }`; kept for compatibility. Programmed answers for
	 * `host.http.fetch`, tried in order: the first responder that does not
	 * return `undefined` answers the call, matched on the recorded request
	 * (url, method, headers, body). A call no responder answers rejects with
	 * `plugin.test_host_unsupported` — the host never invents an empty success.
	 */
	httpFetchResponders?: readonly PluginTestHostHttpResponder[] | undefined;
	/** Deprecated alias for `limits.storageQuotaBytes` (or `manifest.quotas.storageBytes`); kept for compatibility. */
	storageQuotaBytes?: number | undefined;
	/** Deprecated alias for `limits.notificationsPerDay`; kept for compatibility. */
	notificationsPerDay?: number | undefined;
	/** Deprecated alias for `limits.jobTimeoutMs`; kept for compatibility. */
	jobTimeoutMs?: number | undefined;
	/** Deprecated alias for `limits.routeTimeoutMs`; kept for compatibility. */
	routeTimeoutMs?: number | undefined;
	/** Deprecated alias for `limits.hookTimeoutMs`; kept for compatibility. */
	hookTimeoutMs?: number | undefined;
	/** Deprecated alias for `limits.accessPolicyTimeoutMs`; kept for compatibility. */
	accessPolicyTimeoutMs?: number | undefined;
	/** Deprecated alias for `limits.eventHandlerTimeoutMs`; kept for compatibility. */
	eventHandlerTimeoutMs?: number | undefined;
}

/**
 * Deprecated alias for {@link PluginTestHostOptions}; kept for compatibility.
 * The former open shape also carried the plugin's own configuration keys;
 * those now belong in `options.config` — host options no longer reach
 * `host.config`.
 */
export type PluginTestHostConfig<Config extends PluginConfig = PluginConfig> = PluginTestHostOptions<Config>;

/**
 * Decides whether a profile locks admin access for `callRoute`; see
 * {@link PluginTestHostOptions.isAdminProfileRestricted}. Mirrors the
 * server's `isAdminProfileRestricted(profileId)` check.
 */
export type PluginTestHostAdminProfileRestrictedResolver = (profileId: string | undefined) => boolean | Promise<boolean>;

/**
 * The caller a test supplies to `callRoute`: the production dispatch facts
 * plus its test-only inputs. `apiKeyScope` is the caller's API-key scope and
 * `storedRole` is the role stored on the user row (consulted on `admin`
 * routes only when the session `role` is not `"admin"`, exactly like
 * production); both default to the current behavior when unset (`full`
 * scope, no stored role). Neither fact ever reaches the handler — it sees
 * the plain {@link PluginHttpUser}, with `role` defaulted to `"user"` when
 * the session carries none and the supplied `name`/`profileName` forwarded
 * like production (public routes stay anonymous and drop them).
 */
export interface PluginTestHostRouteUser extends Omit<PluginHttpUser, "role"> {
	role?: string | undefined;
	apiKeyScope?: ApiKeyScope | undefined;
	storedRole?: string | undefined;
}

/** Inputs a test supplies to `callRoute`; only method and path are required. */
export interface PluginTestHostRouteRequest {
	params?: Readonly<Record<string, string>> | undefined;
	query?: Readonly<Record<string, string>> | undefined;
	body?: unknown;
	rawBody?: Uint8Array | undefined;
	headers?: Readonly<Record<string, string>> | undefined;
	user?: PluginTestHostRouteUser | undefined;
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
	/** The attempt number the handler sees (floored, clamped to 1–25 like the server's retry cap); defaults to 1. */
	attempt?: number | undefined;
}

/** Optional driver inputs for `runJobWithRetries`; `attempts`/`backoff` override the job definition's own options. */
export interface PluginTestHostJobRetryOptions extends PluginTestHostJobOptions {
	/** Total runs including the first (floored, clamped to 1–25, refused when non-finite — the server's enqueue rules). */
	attempts?: number | undefined;
	backoff?: { type: BackoffType; delayMs: number } | undefined;
}

/** What `runJobWithRetries` ran: every attempt number, each successful result, and the delays that would have been waited between attempts (recorded, never slept). */
export interface PluginTestHostJobRetryResult {
	readonly attemptsRun: readonly number[];
	readonly results: readonly unknown[];
	readonly delaysMs: readonly number[];
	/** Present when the last attempt failed; intermediate failures are consumed by the retry loop. */
	readonly error?: unknown;
}

/**
 * The simulated request `history` and `profilePolicies.getForProfile` are
 * scoped to, set with `setRequestContext`. `undefined` (the default) is the
 * background case: history refuses, policy reads are trusted.
 */
export interface PluginTestHostRequestContext {
	profileId?: string | undefined;
	user?: PluginHttpUser | undefined;
	isPublic?: boolean | undefined;
}

/** One outbound HTTP call recorded by the test host, as `host.http.fetch` received it. */
export interface PluginTestHostHttpCapture {
	url: string;
	method: string;
	headers: Record<string, string>;
	/** The request body as text; a stream body is not consumed for the capture and reads as empty. */
	body: string;
}

/** A programmed `host.http.fetch` answer given as data; a fresh `Response` is built per call. */
export interface PluginTestHostHttpResponseSpec {
	status?: number | undefined;
	headers?: Record<string, string> | undefined;
	body?: BodyInit | null | undefined;
}

/**
 * One programmed `host.http.fetch` answer. Return `undefined` when the request
 * is not yours and the next responder gets it; a returned `Response` is cloned
 * per call, so one instance may answer repeatedly.
 */
export type PluginTestHostHttpResponder = (
	request: PluginTestHostHttpCapture,
) => PluginTestHostHttpResponseSpec | Response | undefined | Promise<PluginTestHostHttpResponseSpec | Response | undefined>;

/** One entry `host.logger` recorded instead of emitting; hook and provider failures are assertable through it. */
export interface PluginTestHostLogEntry {
	readonly level: LogLevel;
	readonly message: string;
	readonly error?: unknown;
	readonly meta?: Record<string, unknown> | undefined;
}

/**
 * Programmed outcomes for `host.playback.authorize` / `terminate`. Without
 * them the test host allows every authorization and reports no termination
 * (`false`), recording each call either way. A programmed `authorize` may
 * deny (with an optional `code`) per session context; its decision is what
 * `playbackAuthorizations` records. A programmed `authorize` that throws,
 * rejects or exceeds the `accessPolicyTimeoutMs` budget fails closed like
 * production: it resolves `{ allowed: false, code: "PLUGIN_AUTHORIZE_UNAVAILABLE" }`
 * and records the denial, instead of rejecting. Capability refusals are the
 * host gate's, not the authorizer's, and still reject. Like production, the
 * programmed `authorize` runs without the simulated request context: the
 * `setRequestContext` binding is suspended for the call and restored after it,
 * so context-scoped reads inside the authorizer refuse as background calls.
 * The suspension is sequential-only: it swaps one shared field, so
 * overlapping `authorize` calls can restore each other's context (production
 * isolates concurrent requests with `AsyncLocalStorage`). Await each
 * `authorize` call before starting the next instead of running programmed
 * authorizers concurrently.
 * `terminateResults` are consumed in order, one per `terminate` call; once
 * exhausted, `terminate` returns to `false`.
 */
export interface PluginTestHostPlaybackOptions {
	authorize?:
		| ((context: PluginPlaybackAuthorizationContext) => PluginPlaybackAuthorizationResult | Promise<PluginPlaybackAuthorizationResult>)
		| undefined;
	terminateResults?: readonly boolean[] | undefined;
}

/** Seeded result for `ffmpeg.runAnalyse`; unset means the host's success stub. */
export interface PluginTestHostFfmpegAnalyseResult {
	exitCode: number;
	stdout?: Uint8Array | undefined;
	stderr?: string | undefined;
}
