import { describe, expect, test } from "bun:test";

import type { IsAssignable } from "../tests/helpers/is-assignable";
import {
	PLUGIN_CONTRIBUTION_LIMITS,
	PLUGIN_MANIFEST_MAX_CONFLICTS,
	PLUGIN_MANIFEST_MAX_DEPENDENCIES,
	PLUGIN_MANIFEST_MAX_HOSTS,
	PLUGIN_MANIFEST_MAX_PERMISSIONS,
	PLUGIN_MANIFEST_MAX_SERVICES,
	PLUGIN_PROVIDER_KIND_MAXIMA,
	PLUGIN_QUOTA_MAX,
} from "./manifest";
import { type ManifestIssue, type ManifestIssueParams, type ManifestRuleId, validateManifestDocument } from "./manifest-rules";

/**
 * The fixtures below are the server validator's own cases
 * (`reelvault/src/plugins/lifecycle/manifest/*.test.ts`), reduced to the rule
 * id + path an adapter can render. Expected values are the server codes'
 * authoring counterparts, never a recomputation of the module under test.
 *
 * Adapter parity note (neither adapter is edited here): the template preflight
 * (`plugin-template/scripts/check.ts`) has no host grammar, dependency
 * duplicate/overlap, provides/requires entry grammar, isolation, csp or
 * checksum/signature check; the plugins checker
 * (`plugins/scripts/lib/check-plugin/manifest.ts`) has no CSP source/cap
 * check. Both can call `validateManifestDocument` and map `rule` to their own
 * diagnostic code instead of growing private copies of these rules.
 */

interface ExpectedIssue {
	rule: ManifestRuleId;
	path: string;
}

/** Compile probes: `bun run check-types` fails when the exported shape narrows or a rule id is misspelled. */
type _IssueShape = IsAssignable<
	ManifestIssue,
	{ readonly rule: ManifestRuleId; readonly path: string; readonly params?: ManifestIssueParams | undefined }
>;
type _IssueIsExact = IsAssignable<
	{ readonly rule: ManifestRuleId; readonly path: string; readonly params?: ManifestIssueParams | undefined },
	ManifestIssue
>;
type _RuleIsString = IsAssignable<ManifestRuleId, string>;
type _UnknownRule = IsAssignable<"manifest.not_a_rule", ManifestRuleId>;
const _probes: [_IssueShape, _IssueIsExact, _RuleIsString, _UnknownRule] = [true, true, true, false];

const BASE_MANIFEST: Record<string, unknown> = {
	id: "com.example.demo",
	name: "Demo plugin",
	version: "1.0.0",
	entry: "./index.js",
	capabilities: ["storage"],
};

const V2_MANIFEST: Record<string, unknown> = {
	...BASE_MANIFEST,
	apiVersion: 2,
	permissions: [{ name: "storage", reason: "Persists plugin settings." }],
};

function withBase(overrides: Record<string, unknown>): Record<string, unknown> {
	return { ...BASE_MANIFEST, ...overrides };
}

function withV2(overrides: Record<string, unknown>): Record<string, unknown> {
	return { ...V2_MANIFEST, ...overrides };
}

function rulesOf(value: unknown): ExpectedIssue[] {
	return validateManifestDocument(value).map(({ rule, path }) => ({ rule, path }));
}

function deepFreeze(value: unknown): unknown {
	if (typeof value !== "object" || value === null) return value;
	for (const nested of Object.values(value)) deepFreeze(nested);
	return Object.freeze(value);
}

function fullValidManifest(): Record<string, unknown> {
	return withV2({
		capabilities: ["storage", "httpRoute"],
		permissions: [
			{ name: "storage", reason: "Persists plugin settings." },
			{ name: "httpRoute", reason: "Serves the admin page." },
		],
		description: "A plugin that demonstrates every manifest field.",
		homepage: "https://example.com/plugins/demo",
		license: "MIT",
		minServerVersion: "1.8.0",
		csp: { "img-src": ["https://images.example.com", "https://*.cdn.example.com:8443"] },
		isolation: "in-process",
		contributes: {
			operations: [
				{ id: "search.query", phase: "before", priority: 10 },
				{ id: "search.query", phase: "after" },
			],
			events: ["media.added"],
			providers: [{ id: "demo.metadata", kind: "metadata" }],
			routes: [{ method: "GET", path: "/demo/items", access: "user" }],
			jobs: ["demo.sync"],
			ui: "./ui.js",
			services: [{ id: "demo.service", version: "1.0.0" }],
		},
		dependencies: [{ id: "com.example.base", version: "1.0.0", optional: true }],
		conflictsWith: ["com.example.other"],
		provides: [{ id: "demo.service", version: "1.0.0" }],
		requires: [{ id: "other.service", version: "1.0.0" }],
		hosts: ["example.com", "https://api.example.com:8443"],
		quotas: { storageBytes: PLUGIN_QUOTA_MAX.storageBytes, httpRequestsPerMinute: 100 },
		checksum: `sha256-${"a".repeat(64)}`,
		signature: "A".repeat(43),
	});
}

describe("validateManifestDocument acceptance", () => {
	test("accepts a minimal v1 manifest", () => {
		expect(rulesOf(BASE_MANIFEST)).toEqual([]);
	});

	test("accepts every optional field and contribution kind on a v2 manifest", () => {
		expect(rulesOf(fullValidManifest())).toEqual([]);
	});

	test("accepts a site-relative homepage and http hosts with a port", () => {
		expect(rulesOf(withBase({ homepage: "/plugins/demo", hosts: ["http://example.com:8080"] }))).toEqual([]);
	});

	test("accepts the same operation id in two phases", () => {
		const value = withBase({
			contributes: {
				operations: [
					{ id: "search.query", phase: "before" },
					{ id: "search.query", phase: "after" },
				],
			},
		});

		expect(rulesOf(value)).toEqual([]);
	});

	test("accepts a route method outside PLUGIN_HTTP_METHODS, as the server does", () => {
		const value = withBase({ contributes: { routes: [{ method: "FETCH", path: "/demo", access: "public" }] } });

		expect(rulesOf(value)).toEqual([]);
	});

	test("accepts duplicate contributes.services entries, which the server does not dedupe", () => {
		const contract = { id: "demo.service", version: "1.0.0" };
		const value = withBase({ contributes: { services: [contract, contract] } });

		expect(rulesOf(value)).toEqual([]);
	});

	test("accepts a manifest that opts into worker isolation", () => {
		expect(rulesOf(withBase({ isolation: "worker" }))).toEqual([]);
	});

	test("does not mutate the document it validates", () => {
		const value = fullValidManifest();

		expect(rulesOf(deepFreeze(value))).toEqual([]);
		expect(value).toEqual(fullValidManifest());
	});
});

describe("validateManifestDocument document and base fields", () => {
	test.each([
		["null", null],
		["an array", []],
		["a string", "plugin.json"],
		["a number", 42],
	])("stops at a non-object document: %s", (_label, value) => {
		expect(rulesOf(value)).toEqual([{ rule: "manifest.not_object", path: "" }]);
	});

	const cases: Array<[string, Record<string, unknown>, ExpectedIssue[]]> = [
		["an id with a space", withBase({ id: "bad id" }), [{ rule: "manifest.id_invalid", path: "id" }]],
		["a non-string id", withBase({ id: 7 }), [{ rule: "manifest.id_invalid", path: "id" }]],
		["a blank name", withBase({ name: "   " }), [{ rule: "manifest.name_invalid", path: "name" }]],
		["a missing version", withBase({ version: undefined }), [{ rule: "manifest.version_invalid", path: "version" }]],
		["an entry without ./", withBase({ entry: "index.js" }), [{ rule: "manifest.entry_invalid", path: "entry" }]],
		["an absolute entry", withBase({ entry: "/srv/index.js" }), [{ rule: "manifest.entry_invalid", path: "entry" }]],
		[
			"a capabilities list with a non-string",
			withBase({ capabilities: ["storage", 7] }),
			[{ rule: "manifest.capabilities_invalid", path: "capabilities" }],
		],
		["an empty capabilities list", withBase({ capabilities: [] }), [{ rule: "manifest.capabilities_empty", path: "capabilities" }]],
		[
			"a repeated capability",
			withBase({ capabilities: ["storage", "storage"] }),
			[{ rule: "manifest.capability_duplicate", path: "capabilities[1]" }],
		],
		[
			"an unknown capability",
			withBase({ capabilities: ["storage", "teleport"] }),
			[{ rule: "manifest.capability_unsupported", path: "capabilities[1]" }],
		],
		["a blank description", withBase({ description: "" }), [{ rule: "manifest.description_invalid", path: "description" }]],
		["a protocol-relative homepage", withBase({ homepage: "//evil.example" }), [{ rule: "manifest.homepage_invalid", path: "homepage" }]],
		["a non-http homepage", withBase({ homepage: "ftp://example.com" }), [{ rule: "manifest.homepage_invalid", path: "homepage" }]],
		[
			"a script-scheme homepage",
			withBase({ homepage: ["javascript", "alert(1)"].join(":") }),
			[{ rule: "manifest.homepage_invalid", path: "homepage" }],
		],
		["a blank license", withBase({ license: "  " }), [{ rule: "manifest.license_invalid", path: "license" }]],
		[
			"a two-part minServerVersion",
			withBase({ minServerVersion: "1.8" }),
			[{ rule: "manifest.min_server_version_invalid", path: "minServerVersion" }],
		],
		[
			"a v-prefixed minServerVersion",
			withBase({ minServerVersion: "v1.8.0" }),
			[{ rule: "manifest.min_server_version_invalid", path: "minServerVersion" }],
		],
	];

	test.each(cases)("rejects %s", (_label, value, expected) => {
		expect(rulesOf(value)).toEqual(expected);
	});

	test("accepts a prerelease minServerVersion", () => {
		expect(rulesOf(withBase({ minServerVersion: "1.8.0-rc.1" }))).toEqual([]);
	});
});

describe("validateManifestDocument csp", () => {
	const cases: Array<[string, unknown, ExpectedIssue[]]> = [
		["a non-object csp", [], [{ rule: "manifest.csp_invalid", path: "csp" }]],
		[
			"a script directive",
			{ "script-src": ["https://example.com"] },
			[{ rule: "manifest.csp_directive_unsupported", path: "csp.script-src" }],
		],
		["an empty directive list", { "img-src": [] }, [{ rule: "manifest.csp_directive_empty", path: "csp.img-src" }]],
		[
			"a source with a path",
			{ "img-src": ["https://example.com/logo.png"] },
			[{ rule: "manifest.csp_source_invalid", path: "csp.img-src[0]" }],
		],
		["a non-string source", { "img-src": [7] }, [{ rule: "manifest.csp_source_invalid", path: "csp.img-src[0]" }]],
	];

	test.each(cases)("rejects %s", (_label, csp, expected) => {
		expect(rulesOf(withBase({ csp }))).toEqual(expected);
	});

	test("rejects more than the shared source cap across directives", () => {
		const source = (index: number): string => `https://cdn${index}.example.com`;
		const sources = Array.from({ length: 51 }, (_, index) => source(index));

		expect(rulesOf(withBase({ csp: { "img-src": sources.slice(0, 30), "media-src": sources.slice(30) } }))).toEqual([
			{ rule: "manifest.csp_too_many_sources", path: "csp" },
		]);
	});
});

describe("validateManifestDocument v2 fields", () => {
	const cases: Array<[string, Record<string, unknown>, ExpectedIssue[]]> = [
		["an unsupported apiVersion", withBase({ apiVersion: 3 }), [{ rule: "manifest.api_version_unsupported", path: "apiVersion" }]],
		["a non-string apiVersion", withBase({ apiVersion: "2" }), [{ rule: "manifest.api_version_unsupported", path: "apiVersion" }]],
		["a process isolation", withBase({ isolation: "process" }), [{ rule: "manifest.isolation_unsupported", path: "isolation" }]],
		["a non-array permissions field", withBase({ permissions: {} }), [{ rule: "manifest.permissions_invalid", path: "permissions" }]],
		["a non-object permission", withBase({ permissions: [null] }), [{ rule: "manifest.permission_invalid", path: "permissions[0]" }]],
		[
			"a permission without a name",
			withBase({ permissions: [{ reason: "x" }] }),
			[{ rule: "manifest.permission_invalid", path: "permissions[0].name" }],
		],
		[
			"an unknown permission",
			withBase({ permissions: [{ name: "teleport", reason: "x" }] }),
			[{ rule: "manifest.permission_unsupported", path: "permissions[0].name" }],
		],
		[
			"a repeated permission",
			withBase({
				permissions: [
					{ name: "storage", reason: "x" },
					{ name: "storage", reason: "y" },
				],
			}),
			[{ rule: "manifest.permission_duplicate", path: "permissions[1].name" }],
		],
		[
			"a permission without a reason",
			withBase({ permissions: [{ name: "storage", reason: "" }] }),
			[{ rule: "manifest.permission_reason_empty", path: "permissions[0].reason" }],
		],
		["v2 without permissions", withV2({ permissions: undefined }), [{ rule: "manifest.permissions_required", path: "permissions" }]],
		[
			"v2 missing a capability permission",
			withV2({ permissions: [{ name: "httpRoute", reason: "x" }] }),
			[{ rule: "manifest.permission_missing", path: "permissions" }],
		],
	];

	test.each(cases)("rejects %s", (_label, value, expected) => {
		expect(rulesOf(value)).toEqual(expected);
	});

	test("reports the missing capability as an issue param", () => {
		const [issue] = validateManifestDocument(withV2({ permissions: [{ name: "httpRoute", reason: "x" }] }));

		expect(issue?.params).toEqual({ capability: "storage" });
	});

	test("does not cascade coverage when the capability list itself is malformed", () => {
		expect(rulesOf(withV2({ capabilities: "storage" }))).toEqual([{ rule: "manifest.capabilities_invalid", path: "capabilities" }]);
		expect(rulesOf(withV2({ capabilities: [], permissions: undefined }))).toEqual([
			{ rule: "manifest.capabilities_empty", path: "capabilities" },
		]);
	});
});

describe("validateManifestDocument contributions", () => {
	const cases: Array<[string, unknown, ExpectedIssue[]]> = [
		["a non-object contributes", [], [{ rule: "manifest.contributions_invalid", path: "contributes" }]],
		["a non-array operations list", { operations: {} }, [{ rule: "manifest.contribution_list_invalid", path: "contributes.operations" }]],
		[
			"a non-object operation",
			{ operations: [null] },
			[{ rule: "manifest.contribution_entry_invalid", path: "contributes.operations[0]" }],
		],
		[
			"an uppercase operation id",
			{ operations: [{ id: "Search.Query", phase: "before" }] },
			[{ rule: "manifest.operation_id_invalid", path: "contributes.operations[0].id" }],
		],
		[
			"an unknown operation phase",
			{ operations: [{ id: "search.query", phase: "during" }] },
			[{ rule: "manifest.operation_phase_unsupported", path: "contributes.operations[0].phase" }],
		],
		[
			"a fractional operation priority",
			{ operations: [{ id: "search.query", phase: "before", priority: 1.5 }] },
			[{ rule: "manifest.operation_priority_invalid", path: "contributes.operations[0].priority" }],
		],
		[
			"a repeated operation id and phase",
			{
				operations: [
					{ id: "search.query", phase: "before" },
					{ id: "search.query", phase: "before" },
				],
			},
			[{ rule: "manifest.contribution_duplicate", path: "contributes.operations[1]" }],
		],
		["a blank event name", { events: [""] }, [{ rule: "manifest.contribution_entry_invalid", path: "contributes.events[0]" }]],
		[
			"a repeated event name",
			{ events: ["media.added", "media.added"] },
			[{ rule: "manifest.contribution_duplicate", path: "contributes.events[1]" }],
		],
		[
			"an invalid provider id",
			{ providers: [{ id: "Demo.Metadata", kind: "metadata" }] },
			[{ rule: "manifest.provider_id_invalid", path: "contributes.providers[0].id" }],
		],
		[
			"an unknown provider kind",
			{ providers: [{ id: "demo.metadata", kind: "telemetry" }] },
			[{ rule: "manifest.provider_kind_unsupported", path: "contributes.providers[0].kind" }],
		],
		[
			"a repeated provider id and kind",
			{
				providers: [
					{ id: "demo.metadata", kind: "metadata" },
					{ id: "demo.metadata", kind: "metadata" },
				],
			},
			[{ rule: "manifest.contribution_duplicate", path: "contributes.providers[1]" }],
		],
		[
			"a route without a method",
			{ routes: [{ method: "", path: "/demo", access: "public" }] },
			[{ rule: "manifest.route_invalid", path: "contributes.routes[0]" }],
		],
		[
			"a route path without a leading slash",
			{ routes: [{ method: "GET", path: "demo", access: "public" }] },
			[{ rule: "manifest.route_invalid", path: "contributes.routes[0]" }],
		],
		[
			"an unknown route access level",
			{ routes: [{ method: "GET", path: "/demo", access: "guest" }] },
			[{ rule: "manifest.route_access_unsupported", path: "contributes.routes[0].access" }],
		],
		[
			"a route repeated with a different method case",
			{
				routes: [
					{ method: "GET", path: "/demo", access: "public" },
					{ method: "get", path: "/demo", access: "public" },
				],
			},
			[{ rule: "manifest.contribution_duplicate", path: "contributes.routes[1]" }],
		],
		["a blank job name", { jobs: ["  "] }, [{ rule: "manifest.contribution_entry_invalid", path: "contributes.jobs[0]" }]],
		["a ui path without ./", { ui: "ui.js" }, [{ rule: "manifest.contribution_ui_invalid", path: "contributes.ui" }]],
		[
			"a non-object service contribution",
			{ services: [null] },
			[{ rule: "manifest.service_contract_invalid", path: "contributes.services[0]" }],
		],
		[
			"an invalid service id",
			{ services: [{ id: "Demo.Service", version: "1.0.0" }] },
			[{ rule: "manifest.service_contract_invalid", path: "contributes.services[0].id" }],
		],
		[
			"a blank service version",
			{ services: [{ id: "demo.service", version: "" }] },
			[{ rule: "manifest.service_contract_invalid", path: "contributes.services[0].version" }],
		],
	];

	test.each(cases)("rejects %s", (_label, contributes, expected) => {
		expect(rulesOf(withBase({ contributes }))).toEqual(expected);
	});
});

describe("validateManifestDocument dependencies and service contracts", () => {
	const cases: Array<[string, Record<string, unknown>, ExpectedIssue[]]> = [
		["a non-array dependencies field", withBase({ dependencies: {} }), [{ rule: "manifest.dependencies_invalid", path: "dependencies" }]],
		["a non-object dependency", withBase({ dependencies: [null] }), [{ rule: "manifest.dependency_invalid", path: "dependencies[0]" }]],
		[
			"an invalid dependency id",
			withBase({ dependencies: [{ id: "bad id", version: "1.0.0" }] }),
			[{ rule: "manifest.dependency_invalid", path: "dependencies[0].id" }],
		],
		[
			"a blank dependency version",
			withBase({ dependencies: [{ id: "com.example.base", version: "" }] }),
			[{ rule: "manifest.service_contract_invalid", path: "dependencies[0].version" }],
		],
		[
			"a non-boolean dependency optional flag",
			withBase({ dependencies: [{ id: "com.example.base", version: "1.0.0", optional: "yes" }] }),
			[{ rule: "manifest.dependency_invalid", path: "dependencies[0].optional" }],
		],
		[
			"a repeated dependency",
			withBase({
				dependencies: [
					{ id: "com.example.base", version: "1.0.0" },
					{ id: "com.example.base", version: "1.0.0" },
				],
			}),
			[{ rule: "manifest.dependency_duplicate", path: "dependencies[1]" }],
		],
		[
			"a non-array conflictsWith field",
			withBase({ conflictsWith: "com.example.other" }),
			[{ rule: "manifest.conflicts_invalid", path: "conflictsWith" }],
		],
		["an invalid conflict id", withBase({ conflictsWith: ["bad id"] }), [{ rule: "manifest.conflict_invalid", path: "conflictsWith[0]" }]],
		[
			"a repeated conflict",
			withBase({ conflictsWith: ["com.example.other", "com.example.other"] }),
			[{ rule: "manifest.conflict_duplicate", path: "conflictsWith[1]" }],
		],
		[
			"an id declared as both dependency and conflict",
			withBase({ dependencies: [{ id: "com.example.base", version: "1.0.0" }], conflictsWith: ["com.example.base"] }),
			[{ rule: "manifest.dependency_conflict_overlap", path: "conflictsWith[0]" }],
		],
		["a non-array provides field", withBase({ provides: {} }), [{ rule: "manifest.service_contracts_invalid", path: "provides" }]],
		["a non-object requires entry", withBase({ requires: [null] }), [{ rule: "manifest.service_contract_invalid", path: "requires[0]" }]],
		[
			"an invalid provided service id",
			withBase({ provides: [{ id: "Demo.Service", version: "1.0.0" }] }),
			[{ rule: "manifest.service_contract_invalid", path: "provides[0].id" }],
		],
		[
			"a blank required service version",
			withBase({ requires: [{ id: "other.service", version: "" }] }),
			[{ rule: "manifest.service_contract_invalid", path: "requires[0].version" }],
		],
		[
			"a repeated provided service",
			withBase({
				provides: [
					{ id: "demo.service", version: "1.0.0" },
					{ id: "demo.service", version: "1.0.0" },
				],
			}),
			[{ rule: "manifest.service_contract_duplicate", path: "provides[1]" }],
		],
	];

	test.each(cases)("rejects %s", (_label, value, expected) => {
		expect(rulesOf(value)).toEqual(expected);
	});
});

describe("validateManifestDocument hosts", () => {
	const cases: Array<[string, unknown, ExpectedIssue[]]> = [
		["a non-array hosts field", {}, [{ rule: "manifest.hosts_invalid", path: "hosts" }]],
		["a wildcard host", ["*.example.com"], [{ rule: "manifest.host_wildcard_unsupported", path: "hosts[0]" }]],
		["a host with a path", ["example.com/api"], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
		["a host with userinfo", ["https://user:pass@example.com"], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
		["a non-http host", ["ftp://example.com"], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
		["a protocol-relative host", ["//example.com"], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
		["a host with a query", ["https://example.com?key=1"], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
		["a single-label host", ["localhost"], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
		["a non-string host", [7], [{ rule: "manifest.host_invalid", path: "hosts[0]" }]],
	];

	test.each(cases)("rejects %s", (_label, value, expected) => {
		expect(rulesOf(withBase({ hosts: value }))).toEqual(expected);
	});

	test("reports a wildcard host as an issue param", () => {
		const [issue] = validateManifestDocument(withBase({ hosts: ["*.example.com"] }));

		expect(issue?.params).toEqual({ host: "*.example.com" });
	});
});

describe("validateManifestDocument quotas and digests", () => {
	const cases: Array<[string, Record<string, unknown>, ExpectedIssue[]]> = [
		["a non-object quotas field", withBase({ quotas: [] }), [{ rule: "manifest.quotas_invalid", path: "quotas" }]],
		["a zero storage quota", withBase({ quotas: { storageBytes: 0 } }), [{ rule: "manifest.quota_invalid", path: "quotas.storageBytes" }]],
		[
			"an HTTP quota over the ceiling",
			withBase({ quotas: { httpRequestsPerMinute: PLUGIN_QUOTA_MAX.httpRequestsPerMinute + 1 } }),
			[{ rule: "manifest.quota_invalid", path: "quotas.httpRequestsPerMinute" }],
		],
		[
			"an infinite quota",
			withBase({ quotas: { memoryBytes: Number.POSITIVE_INFINITY } }),
			[{ rule: "manifest.quota_invalid", path: "quotas.memoryBytes" }],
		],
		["a malformed checksum", withBase({ checksum: "sha256-xyz" }), [{ rule: "manifest.checksum_invalid", path: "checksum" }]],
		["a numeric checksum", withBase({ checksum: 7 }), [{ rule: "manifest.checksum_invalid", path: "checksum" }]],
		["a short signature", withBase({ signature: "short" }), [{ rule: "manifest.signature_invalid", path: "signature" }]],
	];

	test.each(cases)("rejects %s", (_label, value, expected) => {
		expect(rulesOf(value)).toEqual(expected);
	});

	test("ignores unknown quota keys, as the server does", () => {
		expect(rulesOf(withBase({ quotas: { unknownBudget: 1 } }))).toEqual([]);
	});

	test("reports the quota ceiling as an issue param", () => {
		const [issue] = validateManifestDocument(withBase({ quotas: { cpuMsPerCall: 0 } }));

		expect(issue?.params).toEqual({ field: "quotas.cpuMsPerCall", max: PLUGIN_QUOTA_MAX.cpuMsPerCall });
	});
});

describe("validateManifestDocument caps", () => {
	test("hosts accepts the cap and rejects one past it", () => {
		const hosts = (count: number): string[] => Array.from({ length: count }, (_, index) => `h${index}.example.com`);

		expect(rulesOf(withBase({ hosts: hosts(PLUGIN_MANIFEST_MAX_HOSTS) }))).toEqual([]);
		expect(rulesOf(withBase({ hosts: hosts(PLUGIN_MANIFEST_MAX_HOSTS + 1) }))).toEqual([
			{ rule: "manifest.hosts_too_many", path: "hosts" },
		]);
	});

	test("dependencies accepts the cap and rejects one past it", () => {
		const dependencies = (count: number) =>
			Array.from({ length: count }, (_, index) => ({ id: `com.example.dep${index}`, version: "1.0.0" }));

		expect(rulesOf(withBase({ dependencies: dependencies(PLUGIN_MANIFEST_MAX_DEPENDENCIES) }))).toEqual([]);
		expect(rulesOf(withBase({ dependencies: dependencies(PLUGIN_MANIFEST_MAX_DEPENDENCIES + 1) }))).toEqual([
			{ rule: "manifest.dependencies_too_many", path: "dependencies" },
		]);
	});

	test("conflictsWith accepts the cap and rejects one past it", () => {
		const conflicts = (count: number): string[] => Array.from({ length: count }, (_, index) => `com.example.conflict${index}`);

		expect(rulesOf(withBase({ conflictsWith: conflicts(PLUGIN_MANIFEST_MAX_CONFLICTS) }))).toEqual([]);
		expect(rulesOf(withBase({ conflictsWith: conflicts(PLUGIN_MANIFEST_MAX_CONFLICTS + 1) }))).toEqual([
			{ rule: "manifest.conflicts_too_many", path: "conflictsWith" },
		]);
	});

	test("provides accepts the cap and rejects one past it", () => {
		const contracts = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `svc${index}`, version: "1.0.0" }));

		expect(rulesOf(withBase({ provides: contracts(PLUGIN_MANIFEST_MAX_SERVICES) }))).toEqual([]);
		expect(rulesOf(withBase({ provides: contracts(PLUGIN_MANIFEST_MAX_SERVICES + 1) }))).toEqual([
			{ rule: "manifest.service_contracts_too_many", path: "provides" },
		]);
	});

	test("operations accepts the cap and rejects one past it", () => {
		const operations = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `op.a${index}`, phase: "before" }));

		expect(rulesOf(withBase({ contributes: { operations: operations(PLUGIN_CONTRIBUTION_LIMITS.operations) } }))).toEqual([]);
		expect(rulesOf(withBase({ contributes: { operations: operations(PLUGIN_CONTRIBUTION_LIMITS.operations + 1) } }))).toEqual([
			{ rule: "manifest.contribution_list_too_many", path: "contributes.operations" },
		]);
	});

	test("events, routes and jobs accept their cap and reject one past it", () => {
		const names = (count: number): string[] => Array.from({ length: count }, (_, index) => `item${index}`);
		const routes = (count: number) =>
			Array.from({ length: count }, (_, index) => ({ method: "GET", path: `/r${index}`, access: "public" }));

		expect(rulesOf(withBase({ contributes: { events: names(PLUGIN_CONTRIBUTION_LIMITS.events) } }))).toEqual([]);
		expect(rulesOf(withBase({ contributes: { events: names(PLUGIN_CONTRIBUTION_LIMITS.events + 1) } }))).toEqual([
			{ rule: "manifest.contribution_list_too_many", path: "contributes.events" },
		]);

		expect(rulesOf(withBase({ contributes: { routes: routes(PLUGIN_CONTRIBUTION_LIMITS.routes) } }))).toEqual([]);
		expect(rulesOf(withBase({ contributes: { routes: routes(PLUGIN_CONTRIBUTION_LIMITS.routes + 1) } }))).toEqual([
			{ rule: "manifest.contribution_list_too_many", path: "contributes.routes" },
		]);

		expect(rulesOf(withBase({ contributes: { jobs: names(PLUGIN_CONTRIBUTION_LIMITS.jobs) } }))).toEqual([]);
		expect(rulesOf(withBase({ contributes: { jobs: names(PLUGIN_CONTRIBUTION_LIMITS.jobs + 1) } }))).toEqual([
			{ rule: "manifest.contribution_list_too_many", path: "contributes.jobs" },
		]);
	});

	test("permissions rejects more than the cap before the duplicate diagnostics", () => {
		const permissions = Array.from({ length: PLUGIN_MANIFEST_MAX_PERMISSIONS + 1 }, () => ({
			name: "storage",
			reason: "Stores settings.",
		}));
		const issues = validateManifestDocument(withV2({ permissions }));

		expect(issues[0]).toEqual({
			rule: "manifest.permissions_too_many",
			path: "permissions",
			params: { max: PLUGIN_MANIFEST_MAX_PERMISSIONS },
		});
		expect(issues.filter((issue) => issue.rule === "manifest.permission_duplicate")).toHaveLength(PLUGIN_MANIFEST_MAX_PERMISSIONS);
	});

	test("providers rejects one past a per-kind maximum", () => {
		const max = PLUGIN_PROVIDER_KIND_MAXIMA.metadata;
		const providers = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `p${index}`, kind: "metadata" }));

		expect(rulesOf(withBase({ contributes: { providers: providers(max) } }))).toEqual([]);
		expect(rulesOf(withBase({ contributes: { providers: providers(max + 1) } }))).toEqual([
			{ rule: "manifest.provider_kind_limit", path: "contributes.providers" },
		]);
	});
});

describe("validateManifestDocument issue order", () => {
	test("reports base, csp and v2 issues in server field order", () => {
		const value = withBase({
			id: "bad id",
			apiVersion: 9,
			hosts: ["*.example.com"],
			checksum: "nope",
		});

		expect(rulesOf(value)).toEqual([
			{ rule: "manifest.id_invalid", path: "id" },
			{ rule: "manifest.api_version_unsupported", path: "apiVersion" },
			{ rule: "manifest.host_wildcard_unsupported", path: "hosts[0]" },
			{ rule: "manifest.checksum_invalid", path: "checksum" },
		]);
	});

	test("reports contribution kinds in server validation order", () => {
		const value = withBase({
			contributes: {
				services: [null],
				ui: "ui.js",
				jobs: [""],
				routes: [null],
				providers: [null],
				events: [""],
				operations: [null],
			},
		});

		expect(rulesOf(value)).toEqual([
			{ rule: "manifest.contribution_entry_invalid", path: "contributes.operations[0]" },
			{ rule: "manifest.contribution_entry_invalid", path: "contributes.events[0]" },
			{ rule: "manifest.contribution_entry_invalid", path: "contributes.providers[0]" },
			{ rule: "manifest.contribution_entry_invalid", path: "contributes.routes[0]" },
			{ rule: "manifest.contribution_entry_invalid", path: "contributes.jobs[0]" },
			{ rule: "manifest.contribution_ui_invalid", path: "contributes.ui" },
			{ rule: "manifest.service_contract_invalid", path: "contributes.services[0]" },
		]);
	});

	test("reports an independent v2 failure after a v1 field failure", () => {
		expect(rulesOf(withBase({ name: "", hosts: ["example.com/api"] }))).toEqual([
			{ rule: "manifest.name_invalid", path: "name" },
			{ rule: "manifest.host_invalid", path: "hosts[0]" },
		]);
	});
});
