import type { PluginOperationId, PluginOperationPhase } from "../common/plugin-operations";
import type { PluginManifestApiVersion } from "../common/plugin-runtime-limits";
import {
	PLUGIN_MAX_HTTP_ROUTES,
	PLUGIN_MAX_JOBS,
	PLUGIN_MAX_MEDIA_ANALYZERS,
	PLUGIN_MAX_PROVIDERS,
	PLUGIN_MAX_SCHEDULED_TASKS,
	PLUGIN_MAX_SUBTITLE_PROVIDERS,
} from "../common/plugin-runtime-limits";
import type { PluginEventName } from "./events";
import type { PluginHttpMethod, PluginRouteAccess } from "./http";
import type { PluginCapabilityName, PluginCspDirectives, PluginProviderKind } from "./vocabulary";

export type { PluginOperationPhase } from "../common/plugin-operations";
export type { PluginManifestApiVersion } from "../common/plugin-runtime-limits";
export type { PluginCapabilityName, PluginProviderKind } from "./vocabulary";

/**
 * Manifest grammar shared by the server validator, the author checker and
 * the template preflight, so an id accepted in one place is accepted in all.
 * `PLUGIN_ID_PATTERN` is the plugin id (also dependency/conflict ids);
 * `PLUGIN_OPERATION_ID_PATTERN` is a dotted lowercase operation or provider
 * contribution id. Neither pattern bounds length — callers keep their own
 * length caps.
 */
export const PLUGIN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const PLUGIN_OPERATION_ID_PATTERN = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/;

/**
 * Catalog integrity grammar of the `checksum`/`signature` manifest fields, the
 * hostname grammar of `hosts` entries and the source grammar of `csp`
 * directives. These literals were carried verbatim by the server validator and
 * the plugins author checker; consumers import them from here instead of
 * keeping private copies. The checksum is `sha256-` plus 64 lowercase hex
 * chars; the signature is unpadded base64url of 32-512 chars. The host pattern
 * matches a bare hostname only — callers parse scheme/port/credentials out
 * first (for example via `URL.hostname`), exactly as the server validator does.
 * A CSP source is a plain http(s) origin with an optional `*.` subdomain
 * wildcard and port, never a path.
 */
export const PLUGIN_CHECKSUM_PATTERN = /^sha256-[a-f0-9]{64}$/;
export const PLUGIN_SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{32,512}$/;
export const PLUGIN_HOST_NAME_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
export const PLUGIN_CSP_SOURCE_PATTERN =
	/^https?:\/\/(?:\*\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(?::\d{1,5})?$/i;

/** Hard cap on CSP sources across all directives: a malformed manifest cannot bloat the CSP header on every response. */
export const PLUGIN_CSP_MAX_SOURCES = 50;

/**
 * Isolation modes a manifest may declare: in the server process (the default)
 * or in a killable Worker of its own. A host that cannot run Workers refuses a
 * `"worker"` plugin instead of loading it in process.
 */
export const PLUGIN_ISOLATION_MODES = ["in-process", "worker"] as const;

/** Membership test for untrusted manifest values; the type narrows the same list. */
export const PLUGIN_ISOLATION_MODE_SET: ReadonlySet<string> = new Set(PLUGIN_ISOLATION_MODES);

export type PluginIsolationMode = (typeof PLUGIN_ISOLATION_MODES)[number];

/** Quota ceilings of one manifest, enforced identically by the server and the author checker. */
export const PLUGIN_QUOTA_MAX_STORAGE_BYTES = 1024 * 1024 * 1024;
export const PLUGIN_QUOTA_MAX_HTTP_REQUESTS_PER_MINUTE = 10_000;
export const PLUGIN_QUOTA_MAX_CPU_MS_PER_CALL = 300_000;
export const PLUGIN_QUOTA_MAX_MEMORY_BYTES = 512 * 1024 * 1024;

export const PLUGIN_QUOTA_MAX = {
	storageBytes: PLUGIN_QUOTA_MAX_STORAGE_BYTES,
	httpRequestsPerMinute: PLUGIN_QUOTA_MAX_HTTP_REQUESTS_PER_MINUTE,
	cpuMsPerCall: PLUGIN_QUOTA_MAX_CPU_MS_PER_CALL,
	memoryBytes: PLUGIN_QUOTA_MAX_MEMORY_BYTES,
} as const satisfies Readonly<Record<keyof NonNullable<PluginManifest["quotas"]>, number>>;

/**
 * Maximum declared entries per provider kind in `contributes.providers`.
 * Kinds with a runtime registration cap reuse it (`metadata`, `subtitle`,
 * `analyzer`); the remaining kinds have no runtime count cap — auth providers
 * and notification channels refuse only duplicate ids, and the deprecated
 * `search`/`discovery` kinds are consent metadata that is never reconciled —
 * so their manifest bound is the provider registration ceiling. Because the
 * server reconciles declared providers against runtime registrations, the
 * per-kind maxima must never sit below the runtime caps, or a plugin that
 * registers legally could not declare what it registers.
 */
export const PLUGIN_PROVIDER_KIND_MAXIMA: Readonly<Record<PluginProviderKind, number>> = {
	metadata: PLUGIN_MAX_PROVIDERS,
	subtitle: PLUGIN_MAX_SUBTITLE_PROVIDERS,
	analyzer: PLUGIN_MAX_MEDIA_ANALYZERS,
	search: PLUGIN_MAX_PROVIDERS,
	discovery: PLUGIN_MAX_PROVIDERS,
	auth: PLUGIN_MAX_PROVIDERS,
	notification: PLUGIN_MAX_PROVIDERS,
};

/** All provider kinds share one `contributes.providers` list, so its cap is the sum of the per-kind maxima. */
export const PLUGIN_MANIFEST_MAX_PROVIDERS: number = Object.values(PLUGIN_PROVIDER_KIND_MAXIMA).reduce((total, max) => total + max, 0);

/**
 * Contribution list maxima of one manifest. Routes reuse the runtime route
 * cap; jobs reuse the job plus scheduled-task caps because the manifest jobs
 * list reconciles against job and scheduled-task registrations together.
 * Operations, events and services have no runtime registration cap, so their
 * maxima stay at the bounds the server validator already enforced.
 */
export const PLUGIN_MANIFEST_MAX_OPERATIONS = 64;
export const PLUGIN_MANIFEST_MAX_EVENTS = 64;
export const PLUGIN_MANIFEST_MAX_ROUTES = PLUGIN_MAX_HTTP_ROUTES;
export const PLUGIN_MANIFEST_MAX_JOBS = PLUGIN_MAX_JOBS + PLUGIN_MAX_SCHEDULED_TASKS;
export const PLUGIN_MANIFEST_MAX_SERVICES = 32;

/**
 * Hard caps of the other manifest lists and id/version texts, carried here so
 * the server validator, the author checker and the template preflight refuse
 * the same manifests. `MAX_ID_LENGTH` bounds every identifier the validator
 * checks as an id (plain contribution entries, operation/provider ids,
 * dependency and conflict plugin ids, service ids); `MAX_VERSION_LENGTH`
 * bounds dependency and service-contract versions (`provides`, `requires`,
 * `contributes.services`). `provides`/`requires` share the services bound.
 */
export const PLUGIN_MANIFEST_MAX_PERMISSIONS = 32;
export const PLUGIN_MANIFEST_MAX_HOSTS = 50;
export const PLUGIN_MANIFEST_MAX_HOST_LENGTH = 253;
export const PLUGIN_MANIFEST_MAX_DEPENDENCIES = 32;
export const PLUGIN_MANIFEST_MAX_CONFLICTS = 32;
export const PLUGIN_MANIFEST_MAX_ID_LENGTH = 128;
export const PLUGIN_MANIFEST_MAX_VERSION_LENGTH = 64;

/** Sum of every per-list contribution maximum; derived so the global cap can never undercut a per-kind maximum. */
export const PLUGIN_MANIFEST_MAX_CONTRIBUTIONS =
	PLUGIN_MANIFEST_MAX_OPERATIONS +
	PLUGIN_MANIFEST_MAX_EVENTS +
	PLUGIN_MANIFEST_MAX_PROVIDERS +
	PLUGIN_MANIFEST_MAX_ROUTES +
	PLUGIN_MANIFEST_MAX_JOBS +
	PLUGIN_MANIFEST_MAX_SERVICES;

/** Contribution maxima of one manifest, enforced identically by the server validator, the author checker and the template preflight. */
export const PLUGIN_CONTRIBUTION_LIMITS = {
	operations: PLUGIN_MANIFEST_MAX_OPERATIONS,
	events: PLUGIN_MANIFEST_MAX_EVENTS,
	providers: PLUGIN_MANIFEST_MAX_PROVIDERS,
	routes: PLUGIN_MANIFEST_MAX_ROUTES,
	jobs: PLUGIN_MANIFEST_MAX_JOBS,
	services: PLUGIN_MANIFEST_MAX_SERVICES,
	total: PLUGIN_MANIFEST_MAX_CONTRIBUTIONS,
} as const;

/** A declared operation interception. The runtime registration must match it when `contributes` is present. */
export interface PluginOperationContribution {
	id: PluginOperationId;
	phase: PluginOperationPhase;
	priority?: number | undefined;
}

/** `"search"` and `"discovery"` provider kinds are deprecated since 1.7.0 and scheduled for removal in 2.0.0 (see `PLUGIN_PROVIDER_KIND_RECORDS`). */
export interface PluginProviderContribution {
	id: string;
	kind: PluginProviderKind;
}

export interface PluginRouteContribution {
	method: PluginHttpMethod;
	path: string;
	access: PluginRouteAccess;
}

export interface PluginServiceContract {
	id: string;
	version: string;
}

/**
 * Declarative, serialisable contributions. Optional in manifest v2 so existing
 * plugins keep working; the runtime still records registrations made from
 * `setup()`. The map is open by kind so future extension types can be added
 * without a manifest version bump — but the server validates and reconciles
 * only the kinds named here: an unknown kind (a typo such as `routess`) is
 * silently ignored, never refused and never checked against the runtime.
 */
export interface PluginContributions {
	operations?: PluginOperationContribution[] | undefined;
	events?: PluginEventName[] | undefined;
	providers?: PluginProviderContribution[] | undefined;
	routes?: PluginRouteContribution[] | undefined;
	/**
	 * Legacy job names declared by old manifests. New plugins register jobs
	 * through `host.jobs.register(...)` and omit this list; the server generates
	 * job identities and only reads old declarations for compatibility.
	 */
	jobs?: string[] | undefined;
	/** Relative path to the UI bundle, starting with `"./"`. */
	ui?: string | undefined;
	services?: PluginServiceContract[] | undefined;
	[kind: string]: unknown;
}

export interface PluginDependency {
	id: string;
	version: string;
	optional?: boolean | undefined;
}

export interface PluginPermission {
	name: PluginCapabilityName;
	reason: string;
}

/** Data read before a plugin module is imported. */
export interface PluginManifest {
	id: string;
	name: string;
	version: string;
	entry: string;
	capabilities: PluginCapabilityName[];
	description?: string | undefined;
	homepage?: string | undefined;
	license?: string | undefined;
	/** Oldest server release allowed to install this plugin — the host refuses older ones. */
	minServerVersion?: string | undefined;
	/**
	 * Extra CSP sources the host web UI must allow for plugin-provided content
	 * (artwork CDNs, embedded players, external APIs). Script/style execution is
	 * deliberately not extendable.
	 */
	csp?: PluginCspDirectives | undefined;
	/** Manifest contract version (see `PLUGIN_MANIFEST_API_VERSIONS`). Omitted means the first version; plugins written for 1.4.0 declare the second. */
	apiVersion?: PluginManifestApiVersion | undefined;
	/**
	 * Isolation mode the plugin is authored for. An omitted value (or
	 * `"in-process"`) runs it in the server process; `"worker"` asks the host to
	 * run it in a killable Worker of its own, which a host may refuse.
	 * `"process"` and `"wasm"` are reserved for later optional hardening and are
	 * refused today. See `PLUGIN_ISOLATION_MODES` for the values a host accepts.
	 */
	isolation?: PluginIsolationMode | "process" | "wasm" | undefined;
	/** Capability permissions that require explicit administrator consent before the plugin is enabled. */
	permissions?: PluginPermission[] | undefined;
	/** Declarative contributions validated against the runtime registrations. */
	contributes?: PluginContributions | undefined;
	/** Plugin dependencies loaded in topological order. */
	dependencies?: PluginDependency[] | undefined;
	/** Plugin ids this plugin cannot be enabled with. */
	conflictsWith?: string[] | undefined;
	/** Service contracts this plugin provides to other plugins. */
	provides?: PluginServiceContract[] | undefined;
	/** Service contracts this plugin requires from other plugins. */
	requires?: PluginServiceContract[] | undefined;
	/**
	 * Outbound HTTP hosts the plugin is allowed to reach through the capability host.
	 * Each entry is a bare domain (for example `"example.com"`), optionally with an
	 * `http://`/`https://` scheme and a port — no wildcards, paths, queries or
	 * userinfo. At most 50 entries of at most 253 characters each.
	 */
	hosts?: string[] | undefined;
	/**
	 * Per-plugin resource limits. Every given value must be finite, greater than
	 * zero and no higher than its ceiling (storage 1 GiB, HTTP 10,000/minute,
	 * CPU 300,000 ms/call, memory 512 MiB). Omitted `httpRequestsPerMinute`
	 * defaults to 60/minute at runtime, while omitted `storageBytes` has no
	 * server default. `storageBytes` and `httpRequestsPerMinute` are enforced by
	 * the capability host; `cpuMsPerCall` and `memoryBytes` are validated at
	 * install but not yet enforced.
	 */
	quotas?:
		| {
				/** Combined key-value and blob budget in bytes (enforced; omitted means no server default). */
				storageBytes?: number | undefined;
				/** Outbound HTTP calls per minute (enforced; omitted defaults to 60/minute). */
				httpRequestsPerMinute?: number | undefined;
				/** CPU budget per capability call in milliseconds (validated, not yet enforced). */
				cpuMsPerCall?: number | undefined;
				/** Memory budget in bytes (validated, not yet enforced). */
				memoryBytes?: number | undefined;
		  }
		| undefined;
	/** Catalog integrity digest of the installed package. */
	checksum?: string | undefined;
	/** Catalog signature over the package checksum, when the catalog signs releases. */
	signature?: string | undefined;
}
