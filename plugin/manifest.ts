import type { PluginOperationId, PluginOperationPhase } from "../common/plugin-operations";
import type { PluginEventName } from "./events";
import type { PluginHttpMethod, PluginRouteAccess } from "./http";
import type { PluginCapabilityName, PluginCspDirectives, PluginManifestApiVersion, PluginProviderKind } from "./vocabulary";

export type { PluginOperationPhase } from "../common/plugin-operations";
export type { PluginCapabilityName, PluginManifestApiVersion, PluginProviderKind } from "./vocabulary";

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
	 * Isolation mode the plugin is authored for. 1.4.0 ships only the hardened
	 * in-process model, so an omitted value (or `"in-process"`) is the default;
	 * `"process"` and `"wasm"` are reserved for later optional hardening.
	 */
	isolation?: "in-process" | "process" | "wasm" | undefined;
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
	 * CPU 300,000 ms/call, memory 512 MiB); omitted limits use server defaults.
	 * `storageBytes` and `httpRequestsPerMinute` are enforced by the capability
	 * host; `cpuMsPerCall` and `memoryBytes` are validated at install but not
	 * yet enforced.
	 */
	quotas?:
		| {
				/** Combined key-value and blob budget in bytes (enforced). */
				storageBytes?: number | undefined;
				/** Outbound HTTP calls per minute (enforced). */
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
