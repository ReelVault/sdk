import type { PluginOperationId, PluginOperationPhase } from "../common/plugin-operations";
import type { PluginEventName } from "./events";
import type { PluginHttpMethod, PluginRouteAccess } from "./http";
import type { PluginCapabilityName, PluginCspDirectives } from "./vocabulary";

export type { PluginOperationPhase } from "../common/plugin-operations";
export type { PluginCapabilityName } from "./vocabulary";

/** A declared operation interception. The runtime registration must match it when `contributes` is present. */
export interface PluginOperationContribution {
	id: PluginOperationId;
	phase: PluginOperationPhase;
	priority?: number | undefined;
}

/**
 * Provider contribution kinds. `"search"` and `"discovery"` are deprecated:
 * the server records them as consent metadata only and does not reconcile
 * them against runtime registrations, unlike the other kinds.
 */
export type PluginProviderKind = "metadata" | "subtitle" | "analyzer" | "search" | "discovery" | "auth" | "notification";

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
	/** Manifest contract version. Omitted means v1; plugins written for 1.4.0 declare `2`. */
	apiVersion?: 1 | 2 | undefined;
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
