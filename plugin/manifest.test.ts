import { describe, expect, test } from "bun:test";
import type { PluginGrantView } from "../common/plugin-grants";
import { PLUGIN_STORAGE_KEY_PATTERN } from "../common/plugin-runtime-limits";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import {
	PLUGIN_ID_PATTERN,
	PLUGIN_OPERATION_ID_PATTERN,
	PLUGIN_QUOTA_MAX,
	PLUGIN_QUOTA_MAX_CPU_MS_PER_CALL,
	PLUGIN_QUOTA_MAX_HTTP_REQUESTS_PER_MINUTE,
	PLUGIN_QUOTA_MAX_MEMORY_BYTES,
	PLUGIN_QUOTA_MAX_STORAGE_BYTES,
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
