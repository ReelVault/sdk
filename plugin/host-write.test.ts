import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginManifest } from "./manifest";
import type { PluginAuthProvider, PluginAuthResult, PluginMediaDeleteResult, PluginMetadataPatch } from "./types";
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

const _manifestWithWriteCapabilities: PluginManifest = {
	id: "org.example.sync",
	name: "Sync plugin",
	version: "1.0.0",
	entry: "./index.ts",
	capabilities: ["metadataRead", "metadataWrite", "mediaWrite", "authProvider"],
	permissions: [{ name: "authProvider", reason: "Sign in with the organisation directory" }],
};
