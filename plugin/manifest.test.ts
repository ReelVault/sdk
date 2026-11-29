import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginManifest } from "./manifest";

/**
 * Manifest type probes are checked by `bun run check-types`. Runtime assertions
 * that restated fixture literals or the capability vocabulary are gone: the
 * annotated types and `satisfies` checks carry the same guarantee at compile time.
 */
type Permission = NonNullable<PluginManifest["permissions"]>[number];
type Quotas = NonNullable<PluginManifest["quotas"]>;

const _manifestProbes: [
	IsAssignable<1, NonNullable<PluginManifest["apiVersion"]>>,
	IsAssignable<2, NonNullable<PluginManifest["apiVersion"]>>,
	IsAssignable<"sandbox", NonNullable<PluginManifest["isolation"]>>,
	IsAssignable<"in-process", NonNullable<PluginManifest["isolation"]>>,
	IsAssignable<{ name: string }, Permission>,
	IsAssignable<{ name: string; reason: string }, Permission>,
	"cpuMs" extends keyof Quotas ? true : false,
	IsAssignable<{ storageBytes: string }, Quotas>,
	IsAssignable<{ storageBytes: number }, Quotas>,
] = [false, true, false, true, false, true, false, false, true];
