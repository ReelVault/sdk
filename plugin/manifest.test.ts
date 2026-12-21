import { describe, expect, test } from "bun:test";

import type { PluginGrantView } from "../common/plugin-grants";
import {
	PLUGIN_MAX_HTTP_ROUTES,
	PLUGIN_MAX_JOBS,
	PLUGIN_MAX_MEDIA_ANALYZERS,
	PLUGIN_MAX_PROVIDERS,
	PLUGIN_MAX_SCHEDULED_TASKS,
	PLUGIN_MAX_SUBTITLE_PROVIDERS,
	PLUGIN_STORAGE_KEY_PATTERN,
} from "../common/plugin-runtime-limits";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import {
	PLUGIN_CHECKSUM_PATTERN,
	PLUGIN_CONTRIBUTION_LIMITS,
	PLUGIN_HOST_NAME_PATTERN,
	PLUGIN_ID_PATTERN,
	PLUGIN_MANIFEST_MAX_CONFLICTS,
	PLUGIN_MANIFEST_MAX_CONTRIBUTIONS,
	PLUGIN_MANIFEST_MAX_DEPENDENCIES,
	PLUGIN_MANIFEST_MAX_EVENTS,
	PLUGIN_MANIFEST_MAX_HOST_LENGTH,
	PLUGIN_MANIFEST_MAX_HOSTS,
	PLUGIN_MANIFEST_MAX_ID_LENGTH,
	PLUGIN_MANIFEST_MAX_JOBS,
	PLUGIN_MANIFEST_MAX_OPERATIONS,
	PLUGIN_MANIFEST_MAX_PERMISSIONS,
	PLUGIN_MANIFEST_MAX_PROVIDERS,
	PLUGIN_MANIFEST_MAX_ROUTES,
	PLUGIN_MANIFEST_MAX_SERVICES,
	PLUGIN_MANIFEST_MAX_VERSION_LENGTH,
	PLUGIN_OPERATION_ID_PATTERN,
	PLUGIN_PROVIDER_KIND_MAXIMA,
	PLUGIN_QUOTA_MAX,
	PLUGIN_QUOTA_MAX_CPU_MS_PER_CALL,
	PLUGIN_QUOTA_MAX_HTTP_REQUESTS_PER_MINUTE,
	PLUGIN_QUOTA_MAX_MEMORY_BYTES,
	PLUGIN_QUOTA_MAX_STORAGE_BYTES,
	PLUGIN_SIGNATURE_PATTERN,
	type PluginManifest,
} from "./manifest";
import { PLUGIN_UI_CUSTOM_ELEMENT_PATTERN, PLUGIN_UI_ID_PATTERN, PLUGIN_UI_PAGE_PATH_PATTERN } from "./ui-manifest";

/**
 * Manifest type probes are checked by `bun run check-types`. The runtime block
 * below pins only the shared manifest/UI grammar literals and quota ceilings
 * that the server validator, the author checker and the template preflight
 * must agree on — expected values are the copies those consumers carried.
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
	IsAssignable<"worker", NonNullable<PluginManifest["isolation"]>>,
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

describe("manifest grammar and quota bounds", () => {
	test("the plugin id pattern is the server, checker and template grammar", () => {
		expect(PLUGIN_ID_PATTERN.source).toBe("^[A-Za-z0-9][A-Za-z0-9._-]*$");
		expect(PLUGIN_ID_PATTERN.test("probe-plugin_1.2")).toBe(true);
		expect(PLUGIN_ID_PATTERN.test("a")).toBe(true);
		expect(PLUGIN_ID_PATTERN.test("-leading-hyphen")).toBe(false);
		expect(PLUGIN_ID_PATTERN.test("has space")).toBe(false);
		expect(PLUGIN_ID_PATTERN.test("has/slash")).toBe(false);
		expect(PLUGIN_ID_PATTERN.test("")).toBe(false);
		// The storage-key grammar is the same literal today; pinning the
		// equality keeps a one-sided edit from silently splitting them.
		expect(PLUGIN_STORAGE_KEY_PATTERN.source).toBe(PLUGIN_ID_PATTERN.source);
	});

	test("the operation id pattern is the dotted lowercase grammar", () => {
		expect(PLUGIN_OPERATION_ID_PATTERN.source).toBe("^[a-z][a-z0-9]*(?:\\.[a-z][a-z0-9]*)*$");
		expect(PLUGIN_OPERATION_ID_PATTERN.test("search.query")).toBe(true);
		expect(PLUGIN_OPERATION_ID_PATTERN.test("search")).toBe(true);
		expect(PLUGIN_OPERATION_ID_PATTERN.test("Search.query")).toBe(false);
		expect(PLUGIN_OPERATION_ID_PATTERN.test("search..query")).toBe(false);
		expect(PLUGIN_OPERATION_ID_PATTERN.test("search.query.")).toBe(false);
		expect(PLUGIN_OPERATION_ID_PATTERN.test("search.query-1")).toBe(false);
		expect(PLUGIN_OPERATION_ID_PATTERN.test("1search")).toBe(false);
	});

	test("quota maxima are the ceilings the server and the checker enforce", () => {
		expect(PLUGIN_QUOTA_MAX_STORAGE_BYTES).toBe(1073741824);
		expect(PLUGIN_QUOTA_MAX_HTTP_REQUESTS_PER_MINUTE).toBe(10000);
		expect(PLUGIN_QUOTA_MAX_CPU_MS_PER_CALL).toBe(300000);
		expect(PLUGIN_QUOTA_MAX_MEMORY_BYTES).toBe(536870912);
		expect(PLUGIN_QUOTA_MAX).toEqual({
			storageBytes: 1073741824,
			httpRequestsPerMinute: 10000,
			cpuMsPerCall: 300000,
			memoryBytes: 536870912,
		});
	});

	// Grammar literals below are the exact copies the server validator
	// (`plugin.constants.ts`, `manifest-v2.validator.ts`) and the plugins
	// author checker carried before they consolidated into the SDK (audit R7 P2 #5).
	test("the checksum pattern is the sha256-hex grammar", () => {
		expect(PLUGIN_CHECKSUM_PATTERN.source).toBe("^sha256-[a-f0-9]{64}$");
		expect(PLUGIN_CHECKSUM_PATTERN.test(`sha256-${"a".repeat(64)}`)).toBe(true);
		expect(PLUGIN_CHECKSUM_PATTERN.test(`sha256-${"0123456789abcdef".repeat(4)}`)).toBe(true);
		expect(PLUGIN_CHECKSUM_PATTERN.test(`sha256-${"A".repeat(64)}`)).toBe(false);
		expect(PLUGIN_CHECKSUM_PATTERN.test(`sha256-${"a".repeat(63)}`)).toBe(false);
		expect(PLUGIN_CHECKSUM_PATTERN.test(`sha256-${"a".repeat(65)}`)).toBe(false);
		expect(PLUGIN_CHECKSUM_PATTERN.test("a".repeat(64))).toBe(false);
	});

	test("the signature pattern is unpadded base64url of 32-512 chars", () => {
		expect(PLUGIN_SIGNATURE_PATTERN.source).toBe("^[A-Za-z0-9_-]{32,512}$");
		expect(PLUGIN_SIGNATURE_PATTERN.test("a".repeat(32))).toBe(true);
		expect(PLUGIN_SIGNATURE_PATTERN.test("a".repeat(512))).toBe(true);
		expect(PLUGIN_SIGNATURE_PATTERN.test(`${"Az09_-".repeat(10)}ab`)).toBe(true);
		expect(PLUGIN_SIGNATURE_PATTERN.test("a".repeat(31))).toBe(false);
		expect(PLUGIN_SIGNATURE_PATTERN.test("a".repeat(513))).toBe(false);
		expect(PLUGIN_SIGNATURE_PATTERN.test(`${"a".repeat(31)}=`)).toBe(false);
		expect(PLUGIN_SIGNATURE_PATTERN.test(`${"a".repeat(31)}+`)).toBe(false);
	});

	test("the host name pattern is dotted labels, case-insensitive, no trailing dot", () => {
		expect(PLUGIN_HOST_NAME_PATTERN.source).toBe("^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$");
		expect(PLUGIN_HOST_NAME_PATTERN.flags).toBe("i");
		expect(PLUGIN_HOST_NAME_PATTERN.test("example.com")).toBe(true);
		expect(PLUGIN_HOST_NAME_PATTERN.test("EXAMPLE.COM")).toBe(true);
		expect(PLUGIN_HOST_NAME_PATTERN.test("a.b")).toBe(true);
		expect(PLUGIN_HOST_NAME_PATTERN.test("cdn-1.example-site.org")).toBe(true);
		expect(PLUGIN_HOST_NAME_PATTERN.test("localhost")).toBe(false);
		expect(PLUGIN_HOST_NAME_PATTERN.test("-example.com")).toBe(false);
		expect(PLUGIN_HOST_NAME_PATTERN.test("example-.com")).toBe(false);
		expect(PLUGIN_HOST_NAME_PATTERN.test("exa_mple.com")).toBe(false);
		expect(PLUGIN_HOST_NAME_PATTERN.test("example.com.")).toBe(false);
		expect(PLUGIN_HOST_NAME_PATTERN.test("example..com")).toBe(false);
	});

	test("contribution maxima match the runtime registration caps", () => {
		// Kinds with a runtime registration cap reuse it; kinds without one
		// (auth, notification, deprecated search/discovery) use the provider ceiling.
		expect(PLUGIN_PROVIDER_KIND_MAXIMA).toEqual({
			metadata: 128,
			subtitle: 128,
			analyzer: 128,
			search: 128,
			discovery: 128,
			auth: 128,
			notification: 128,
		});
		expect(PLUGIN_PROVIDER_KIND_MAXIMA.metadata).toBe(PLUGIN_MAX_PROVIDERS);
		expect(PLUGIN_PROVIDER_KIND_MAXIMA.subtitle).toBe(PLUGIN_MAX_SUBTITLE_PROVIDERS);
		expect(PLUGIN_PROVIDER_KIND_MAXIMA.analyzer).toBe(PLUGIN_MAX_MEDIA_ANALYZERS);
		expect(PLUGIN_PROVIDER_KIND_MAXIMA.auth).toBe(PLUGIN_MAX_PROVIDERS);
		expect(PLUGIN_PROVIDER_KIND_MAXIMA.notification).toBe(PLUGIN_MAX_PROVIDERS);
		// The providers list holds every kind together, so its cap is their sum:
		// a plugin may register up to the per-kind cap of each kind at once.
		expect(PLUGIN_MANIFEST_MAX_PROVIDERS).toBe(896);

		expect(PLUGIN_MANIFEST_MAX_ROUTES).toBe(64);
		expect(PLUGIN_MANIFEST_MAX_ROUTES).toBe(PLUGIN_MAX_HTTP_ROUTES);
		// The manifest jobs list reconciles against job and scheduled-task names.
		expect(PLUGIN_MANIFEST_MAX_JOBS).toBe(64);
		expect(PLUGIN_MANIFEST_MAX_JOBS).toBe(PLUGIN_MAX_JOBS + PLUGIN_MAX_SCHEDULED_TASKS);
		// Operations, events and services have no runtime registration cap; the
		// manifest keeps the bounds the server validator already enforced.
		expect(PLUGIN_MANIFEST_MAX_OPERATIONS).toBe(64);
		expect(PLUGIN_MANIFEST_MAX_EVENTS).toBe(64);
		expect(PLUGIN_MANIFEST_MAX_SERVICES).toBe(32);

		expect(PLUGIN_CONTRIBUTION_LIMITS).toEqual({
			operations: 64,
			events: 64,
			providers: 896,
			routes: 64,
			jobs: 64,
			services: 32,
			total: 1184,
		});
		// The global cap is the sum of the per-list maxima, so it can never make
		// a per-kind maximum unreachable the way the old flat 128 did.
		expect(PLUGIN_MANIFEST_MAX_CONTRIBUTIONS).toBe(64 + 64 + 896 + 64 + 64 + 32);
	});

	// The literals below are the server validator's own copies
	// (`manifest-v2.validator.ts` MAX_HOSTS/MAX_HOST_LENGTH/MAX_DEPENDENCIES/
	// MAX_ID_LENGTH/MAX_VERSION_LENGTH/MAX_PERMISSIONS) before they move here.
	test("manifest list and id/version length caps match the server validator", () => {
		expect(PLUGIN_MANIFEST_MAX_HOSTS).toBe(50);
		expect(PLUGIN_MANIFEST_MAX_HOST_LENGTH).toBe(253);
		expect(PLUGIN_MANIFEST_MAX_DEPENDENCIES).toBe(32);
		expect(PLUGIN_MANIFEST_MAX_CONFLICTS).toBe(32);
		expect(PLUGIN_MANIFEST_MAX_PERMISSIONS).toBe(32);
		expect(PLUGIN_MANIFEST_MAX_ID_LENGTH).toBe(128);
		expect(PLUGIN_MANIFEST_MAX_VERSION_LENGTH).toBe(64);
		// provides/requires share the contributes.services bound in the validator.
		expect(PLUGIN_MANIFEST_MAX_SERVICES).toBe(32);
	});

	test("the UI patterns are the server and checker grammars", () => {
		expect(PLUGIN_UI_ID_PATTERN.source).toBe("^[A-Za-z0-9][A-Za-z0-9._-]*$");
		expect(PLUGIN_UI_ID_PATTERN.test("my-page_1.x")).toBe(true);
		expect(PLUGIN_UI_ID_PATTERN.test("-bad")).toBe(false);

		expect(PLUGIN_UI_PAGE_PATH_PATTERN.source).toBe("^[A-Za-z0-9._-]+$");
		expect(PLUGIN_UI_PAGE_PATH_PATTERN.test("settings")).toBe(true);
		expect(PLUGIN_UI_PAGE_PATH_PATTERN.test("my.page-1_2")).toBe(true);
		expect(PLUGIN_UI_PAGE_PATH_PATTERN.test("nested/path")).toBe(false);
		expect(PLUGIN_UI_PAGE_PATH_PATTERN.test("")).toBe(false);

		expect(PLUGIN_UI_CUSTOM_ELEMENT_PATTERN.source).toBe("^[a-z][a-z0-9._]*-[a-z0-9._-]*$");
		expect(PLUGIN_UI_CUSTOM_ELEMENT_PATTERN.test("rv-panel")).toBe(true);
		expect(PLUGIN_UI_CUSTOM_ELEMENT_PATTERN.test("rv-")).toBe(true);
		expect(PLUGIN_UI_CUSTOM_ELEMENT_PATTERN.test("panel")).toBe(false);
		expect(PLUGIN_UI_CUSTOM_ELEMENT_PATTERN.test("Rv-panel")).toBe(false);
		expect(PLUGIN_UI_CUSTOM_ELEMENT_PATTERN.test("rv-PANEL")).toBe(false);
	});
});
