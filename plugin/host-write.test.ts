import type { PluginManifestApiVersion } from "../common/plugin-runtime-limits";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginConfig } from "./config";
import type { PluginManifest } from "./manifest";
import type {
	PluginAuthProvider,
	PluginAuthResult,
	PluginHistory,
	PluginHost,
	PluginHostForManifest,
	PluginMediaDeleteResult,
	PluginMediaWrite,
	PluginMetadataPatch,
	PluginMetadataWrite,
} from "./types";
import type { PluginCapabilityName } from "./vocabulary";

/**
 * Write-capability contracts are compile-time probes: `bun run check-types`
 * fails when a shape that should be accepted/rejected changes. Runtime
 * behavior of the real host is covered in `testing/index.test.ts`.
 */
const _writeCapabilityProbes: [
	IsAssignable<"metadataWrite", PluginCapabilityName>,
	IsAssignable<"metadataWrites", PluginCapabilityName>,
	"title" extends keyof PluginMetadataPatch ? true : false,
	"contentRating" extends keyof PluginMetadataPatch ? true : false,
	"id" extends keyof PluginMetadataPatch ? true : false,
	"externalIds" extends keyof PluginMetadataPatch ? true : false,
	"genres" extends keyof PluginMetadataPatch ? true : false,
	IsAssignable<{ overview: null }, PluginMetadataPatch>,
	IsAssignable<{ title: number }, PluginMetadataPatch>,
	IsAssignable<{ success: false }, PluginMediaDeleteResult>,
	"success" extends keyof PluginMediaDeleteResult ? true : false,
	IsAssignable<{ username: "grace" }, PluginAuthResult>,
	IsAssignable<{ externalId: "a"; emailVerified: true }, PluginAuthResult>,
	IsAssignable<{ externalId: "a"; emailVerified: "yes" }, PluginAuthResult>,
	IsAssignable<null, Awaited<ReturnType<NonNullable<PluginAuthProvider["authenticate"]>>>>,
] = [true, false, true, true, false, false, false, true, false, false, true, false, true, false, true];

/** A manifest type that declares the write/history capabilities as a concrete tuple. */
interface MediaWriteManifest {
	readonly capabilities: readonly ["mediaWrite", "historyRead"];
}

type ManifestHost = PluginHostForManifest<PluginConfig, MediaWriteManifest>;

/** A capability a manifest declares is non-optional on the host; an undeclared or unknown one stays optional. */
const _capabilityHostProbes: [
	IsAssignable<PluginHost<PluginConfig, ["mediaWrite"]>["mediaWrite"], PluginMediaWrite>,
	IsAssignable<undefined, PluginHost<PluginConfig, ["mediaWrite"]>["mediaWrite"]>,
	IsAssignable<PluginHost["mediaWrite"], PluginMediaWrite>,
	IsAssignable<undefined, PluginHost["mediaWrite"]>,
	IsAssignable<ManifestHost["history"], PluginHistory>,
	IsAssignable<undefined, ManifestHost["history"]>,
	IsAssignable<ManifestHost["metadataWrite"], PluginMetadataWrite>,
	IsAssignable<undefined, ManifestHost["metadataWrite"]>,
	IsAssignable<PluginHost["apiVersion"], PluginManifestApiVersion>,
	IsAssignable<PluginManifestApiVersion, PluginHost["apiVersion"]>,
	IsAssignable<PluginHost["capabilities"], readonly PluginCapabilityName[]>,
] = [true, false, false, true, true, false, false, true, true, true, true];

const _manifestWithWriteCapabilities: PluginManifest = {
	id: "org.example.sync",
	name: "Sync plugin",
	version: "1.0.0",
	entry: "./index.ts",
	capabilities: ["metadataRead", "metadataWrite", "mediaWrite", "authProvider"],
	permissions: [{ name: "authProvider", reason: "Sign in with the organisation directory" }],
};
