import type { PluginGrantView } from "../common/plugin-grants";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginManifest } from "./manifest";

/**
 * Manifest type probes are checked by `bun run check-types`. Runtime assertions
 * that restated fixture literals or the capability vocabulary are gone: the
 * annotated types carry the same guarantee at compile time.
 */
type ApiVersion = NonNullable<PluginManifest["apiVersion"]>;
type Permission = NonNullable<PluginManifest["permissions"]>[number];
type Contributions = NonNullable<PluginManifest["contributes"]>;
type Dependency = NonNullable<PluginManifest["dependencies"]>[number];
type ConflictsWith = NonNullable<PluginManifest["conflictsWith"]>;
type ServiceContract = NonNullable<PluginManifest["provides"]>[number];
type Quotas = NonNullable<PluginManifest["quotas"]>;

const _manifestProbes: [
	IsAssignable<1, ApiVersion>,
	IsAssignable<2, ApiVersion>,
	IsAssignable<3, ApiVersion>,
	IsAssignable<"sandbox", NonNullable<PluginManifest["isolation"]>>,
	IsAssignable<"in-process", NonNullable<PluginManifest["isolation"]>>,
	IsAssignable<{ name: string }, Permission>,
	IsAssignable<{ name: string; reason: string }, Permission>,
	IsAssignable<{ name: "searchHooks"; reason: string }, Permission>,
	IsAssignable<{ name: "notACapability"; reason: string }, Permission>,
	"cpuMs" extends keyof Quotas ? true : false,
	IsAssignable<{ storageBytes: string }, Quotas>,
	IsAssignable<{ storageBytes: number }, Quotas>,
	IsAssignable<{ operations: [{ id: "search.query"; phase: "before"; priority: 5 }] }, Contributions>,
	IsAssignable<{ operations: [{ id: "search.query"; phase: "during" }] }, Contributions>,
	IsAssignable<{ operations: [{ id: "search.querry"; phase: "before" }] }, Contributions>,
	IsAssignable<{ routes: [{ method: "GET"; path: "/x"; access: "user" }] }, Contributions>,
	IsAssignable<{ routes: [{ method: "FETCH"; path: "/x"; access: "user" }] }, Contributions>,
	IsAssignable<{ events: ["metadata.saved"] }, Contributions>,
	IsAssignable<{ events: ["metadata.unknown"] }, Contributions>,
	IsAssignable<{ id: "example"; version: "1.0.0"; optional: true }, Dependency>,
	IsAssignable<{ id: "example" }, Dependency>,
	IsAssignable<string[], ConflictsWith>,
	IsAssignable<number[], ConflictsWith>,
	IsAssignable<{ id: "catalog"; version: "1" }, ServiceContract>,
	IsAssignable<{ id: "catalog" }, ServiceContract>,
	IsAssignable<{ id: "catalog"; version: "1" }, NonNullable<PluginManifest["requires"]>[number]>,
	IsAssignable<ApiVersion, PluginGrantView["apiVersion"]>,
	IsAssignable<PluginGrantView["apiVersion"], ApiVersion>,
] = [
	true,
	true,
	false,
	false,
	true,
	false,
	false,
	true,
	false,
	false,
	false,
	true,
	true,
	false,
	false,
	true,
	false,
	true,
	false,
	true,
	false,
	true,
	false,
	true,
	false,
	true,
	true,
	true,
];
