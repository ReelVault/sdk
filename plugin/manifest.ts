import type { PluginCapabilityName, PluginCspDirectives } from "./vocabulary";

export type { PluginCapabilityName } from "./vocabulary";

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
	apiVersion?: 2 | undefined;
	/**
	 * Isolation mode the plugin is authored for. 1.4.0 ships only the hardened
	 * in-process model, so an omitted value (or `"in-process"`) is the default;
	 * `"process"` and `"wasm"` are reserved for later optional hardening.
	 */
	isolation?: "in-process" | "process" | "wasm" | undefined;
	/** Capability permissions that require explicit administrator consent before the plugin is enabled. */
	permissions?: Array<{ name: string; reason: string }> | undefined;
	/** Outbound HTTP hosts the plugin is allowed to reach through the capability host. */
	hosts?: string[] | undefined;
	/** Per-plugin resource limits enforced by the capability host. Omitted limits use server defaults. */
	quotas?:
		| {
				storageBytes?: number | undefined;
				httpRequestsPerMinute?: number | undefined;
				cpuMsPerCall?: number | undefined;
				memoryBytes?: number | undefined;
		  }
		| undefined;
	/** Catalog integrity digest of the installed package. */
	checksum?: string | undefined;
	/** Catalog signature over the package checksum, when the catalog signs releases. */
	signature?: string | undefined;
}
