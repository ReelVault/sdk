import { isPluginManifestApiVersion, pluginManifestVersionRequiresPermissionCoverage } from "../common/plugin-runtime-limits";
import { isRecord } from "../common/type.utils";
import { PLUGIN_ROUTE_ACCESS_LEVEL_SET } from "./http";
import {
	PLUGIN_CHECKSUM_PATTERN,
	PLUGIN_CONTRIBUTION_LIMITS,
	PLUGIN_CSP_MAX_SOURCES,
	PLUGIN_CSP_SOURCE_PATTERN,
	PLUGIN_HOST_NAME_PATTERN,
	PLUGIN_ID_PATTERN,
	PLUGIN_ISOLATION_MODE_SET,
	PLUGIN_MANIFEST_MAX_CONFLICTS,
	PLUGIN_MANIFEST_MAX_DEPENDENCIES,
	PLUGIN_MANIFEST_MAX_HOST_LENGTH,
	PLUGIN_MANIFEST_MAX_HOSTS,
	PLUGIN_MANIFEST_MAX_ID_LENGTH,
	PLUGIN_MANIFEST_MAX_PERMISSIONS,
	PLUGIN_MANIFEST_MAX_SERVICES,
	PLUGIN_MANIFEST_MAX_VERSION_LENGTH,
	PLUGIN_OPERATION_ID_PATTERN,
	PLUGIN_PROVIDER_KIND_MAXIMA,
	PLUGIN_QUOTA_MAX,
	PLUGIN_SIGNATURE_PATTERN,
} from "./manifest";
import { PLUGIN_OPERATION_PHASE_SET } from "./operations";
import { SERVICE_ID_PATTERN } from "./services";
import { PLUGIN_CAPABILITY_SET, PLUGIN_CSP_DIRECTIVE_SET, PLUGIN_PROVIDER_KINDS, type PluginProviderKind } from "./vocabulary";

/**
 * Stable rule ids of the pure manifest-document rules. They are the authoring
 * vocabulary shared by the author checker and the template preflight; each
 * adapter maps them to its own diagnostic code and message. Server error codes
 * line up 1:1 where the server has a dedicated code (`manifest.id_invalid` →
 * `plugin.id_invalid`, `manifest.host_invalid` → `plugin.host_invalid`, …).
 * The grouped entry rules map to the server's `plugin.contribution_invalid` /
 * `plugin.dependency_invalid` / `plugin.service_contract_invalid` codes, and
 * the issue `path` is the server's `params.field`. Two deliberate quirks of
 * the server are preserved: a dependency's invalid `version` reports
 * `plugin.service_contract_invalid` (historical behaviour), and a route
 * `method` is only required to be a non-empty string, not one of
 * `PLUGIN_HTTP_METHODS` — a manifest the server accepts must not fail here.
 */
export const PLUGIN_MANIFEST_RULE_IDS = [
	"manifest.not_object",
	"manifest.id_invalid",
	"manifest.name_invalid",
	"manifest.version_invalid",
	"manifest.entry_invalid",
	"manifest.capabilities_invalid",
	"manifest.capabilities_empty",
	"manifest.capability_duplicate",
	"manifest.capability_unsupported",
	"manifest.description_invalid",
	"manifest.homepage_invalid",
	"manifest.license_invalid",
	"manifest.min_server_version_invalid",
	"manifest.csp_invalid",
	"manifest.csp_directive_unsupported",
	"manifest.csp_directive_empty",
	"manifest.csp_source_invalid",
	"manifest.csp_too_many_sources",
	"manifest.api_version_unsupported",
	"manifest.isolation_unsupported",
	"manifest.permissions_invalid",
	"manifest.permissions_too_many",
	"manifest.permission_invalid",
	"manifest.permission_unsupported",
	"manifest.permission_duplicate",
	"manifest.permission_reason_empty",
	"manifest.permissions_required",
	"manifest.permission_missing",
	"manifest.contributions_invalid",
	"manifest.contribution_list_invalid",
	"manifest.contribution_list_too_many",
	"manifest.contribution_entry_invalid",
	"manifest.contribution_duplicate",
	"manifest.contributions_too_many",
	"manifest.contribution_ui_invalid",
	"manifest.operation_id_invalid",
	"manifest.operation_phase_unsupported",
	"manifest.operation_priority_invalid",
	"manifest.provider_id_invalid",
	"manifest.provider_kind_unsupported",
	"manifest.provider_kind_limit",
	"manifest.route_invalid",
	"manifest.route_access_unsupported",
	"manifest.dependencies_invalid",
	"manifest.dependencies_too_many",
	"manifest.dependency_invalid",
	"manifest.dependency_duplicate",
	"manifest.conflicts_invalid",
	"manifest.conflicts_too_many",
	"manifest.conflict_invalid",
	"manifest.conflict_duplicate",
	"manifest.dependency_conflict_overlap",
	"manifest.service_contracts_invalid",
	"manifest.service_contracts_too_many",
	"manifest.service_contract_invalid",
	"manifest.service_contract_duplicate",
	"manifest.hosts_invalid",
	"manifest.hosts_too_many",
	"manifest.host_invalid",
	"manifest.host_wildcard_unsupported",
	"manifest.quotas_invalid",
	"manifest.quota_invalid",
	"manifest.checksum_invalid",
	"manifest.signature_invalid",
] as const;

export type ManifestRuleId = (typeof PLUGIN_MANIFEST_RULE_IDS)[number];

/** Scalar interpolation values an adapter may render; the rule id carries the meaning, never prose. */
export type ManifestIssueParams = Readonly<Record<string, string | number | boolean>>;

/** One manifest rule failure: a stable rule id, the JSON path of the offending field and optional scalar params. */
export interface ManifestIssue {
	readonly rule: ManifestRuleId;
	readonly path: string;
	readonly params?: ManifestIssueParams | undefined;
}

/** Mirrors the server's `isValidSemver`: `1.2.3` with an optional prerelease/build suffix, no `v` prefix. */
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/;

/**
 * Pure, runtime-free manifest-document validation for author tooling. It
 * mirrors the server's `validatePluginManifest` / `validateManifestV2` field
 * order and grammar, but collects every issue instead of throwing the first:
 * issues appear in server validation order, a rule is skipped when the field
 * it depends on is absent or malformed (permission coverage needs a version
 * at or after `PLUGIN_MANIFEST_PERMISSION_COVERAGE_FIRST_VERSION`, a
 * non-empty capability list and a permissions array), and
 * independent later fields are still checked after an earlier failure so one
 * run lists every problem.
 *
 * Adapters should render `rule` plus `path` and treat `params` as optional
 * interpolation. Validation stops at the document level only: a non-object
 * manifest yields `manifest.not_object` and nothing else.
 *
 * The document is untrusted input: no Node/Bun APIs are used, only the global
 * `URL` parser for `homepage` and `hosts`. Installation checks outside the
 * document (package size, file existence, UI schema bytes) are not rules here.
 */
export function validateManifestDocument(value: unknown): ManifestIssue[] {
	const issues: ManifestIssue[] = [];
	if (!isRecord(value)) {
		addIssue(issues, "manifest.not_object", "");
		return issues;
	}

	validateBaseFields(value, issues);
	validateCsp(value.csp, issues);
	validateManifestV2Fields(value, issues);

	return issues;
}

function addIssue(issues: ManifestIssue[], rule: ManifestRuleId, path: string, params?: ManifestIssueParams): void {
	issues.push(params === undefined ? { rule, path } : { rule, path, params });
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

/** Every entry must be a non-empty string; anything else makes the whole list malformed (server `assertStringArray`). */
function stringList(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const entries: readonly unknown[] = value;
	const result: string[] = [];
	for (const entry of entries) {
		if (!isNonEmptyString(entry)) return undefined;
		result.push(entry);
	}

	return result;
}

const HOST_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const PROVIDER_KIND_SET: ReadonlySet<string> = new Set(PLUGIN_PROVIDER_KINDS);

function isProviderKind(value: unknown): value is PluginProviderKind {
	return typeof value === "string" && PROVIDER_KIND_SET.has(value);
}

function validateBaseFields(value: Record<string, unknown>, issues: ManifestIssue[]): void {
	if (!(typeof value.id === "string" && PLUGIN_ID_PATTERN.test(value.id))) addIssue(issues, "manifest.id_invalid", "id");
	if (!isNonEmptyString(value.name)) addIssue(issues, "manifest.name_invalid", "name");
	if (!isNonEmptyString(value.version)) addIssue(issues, "manifest.version_invalid", "version");
	// The server also rejects an absolute path; any string starting with "./" is
	// relative on every platform, so the prefix check is the whole rule here.
	if (!(isNonEmptyString(value.entry) && value.entry.startsWith("./"))) addIssue(issues, "manifest.entry_invalid", "entry");

	validateCapabilities(value.capabilities, issues);

	if (value.description !== undefined && !isNonEmptyString(value.description))
		addIssue(issues, "manifest.description_invalid", "description");
	if (value.homepage !== undefined) validateHomepage(value.homepage, issues);
	if (value.license !== undefined && !isNonEmptyString(value.license)) addIssue(issues, "manifest.license_invalid", "license");
	if (value.minServerVersion !== undefined && !(isNonEmptyString(value.minServerVersion) && SEMVER_PATTERN.test(value.minServerVersion)))
		addIssue(issues, "manifest.min_server_version_invalid", "minServerVersion");
}

function validateHomepage(value: unknown, issues: ManifestIssue[]): void {
	if (!isNonEmptyString(value) || value.startsWith("//") || value.startsWith("\\")) {
		addIssue(issues, "manifest.homepage_invalid", "homepage");
		return;
	}
	if (value.startsWith("/")) return;

	try {
		const url = new URL(value);
		if (!HOST_PROTOCOLS.has(url.protocol)) addIssue(issues, "manifest.homepage_invalid", "homepage");
	} catch {
		addIssue(issues, "manifest.homepage_invalid", "homepage");
	}
}

function validateCapabilities(value: unknown, issues: ManifestIssue[]): void {
	const capabilities = stringList(value);
	if (capabilities === undefined) {
		addIssue(issues, "manifest.capabilities_invalid", "capabilities");
		return;
	}
	if (capabilities.length === 0) addIssue(issues, "manifest.capabilities_empty", "capabilities");

	const seen = new Set<string>();
	for (const [index, capability] of capabilities.entries()) {
		if (seen.has(capability)) addIssue(issues, "manifest.capability_duplicate", `capabilities[${index}]`, { capability });
		seen.add(capability);
	}
	for (const [index, capability] of capabilities.entries()) {
		if (!PLUGIN_CAPABILITY_SET.has(capability))
			addIssue(issues, "manifest.capability_unsupported", `capabilities[${index}]`, { capability });
	}
}

function validateCsp(value: unknown, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!isRecord(value)) {
		addIssue(issues, "manifest.csp_invalid", "csp");
		return;
	}

	let total = 0;
	for (const [directive, sources] of Object.entries(value)) {
		const path = `csp.${directive}`;
		if (!PLUGIN_CSP_DIRECTIVE_SET.has(directive)) {
			addIssue(issues, "manifest.csp_directive_unsupported", path, { directive });
			continue;
		}
		if (!Array.isArray(sources) || sources.length === 0) {
			addIssue(issues, "manifest.csp_directive_empty", path, { directive });
			continue;
		}

		const entries: readonly unknown[] = sources;
		for (const [index, source] of entries.entries()) {
			if (!(isNonEmptyString(source) && PLUGIN_CSP_SOURCE_PATTERN.test(source)))
				addIssue(issues, "manifest.csp_source_invalid", `${path}[${index}]`, { directive, source: String(source) });
		}
		total += entries.length;
	}

	if (total > PLUGIN_CSP_MAX_SOURCES) addIssue(issues, "manifest.csp_too_many_sources", "csp", { max: PLUGIN_CSP_MAX_SOURCES });
}

function validateManifestV2Fields(value: Record<string, unknown>, issues: ManifestIssue[]): void {
	if (value.apiVersion !== undefined && !isPluginManifestApiVersion(value.apiVersion))
		addIssue(issues, "manifest.api_version_unsupported", "apiVersion");
	if (value.isolation !== undefined && (typeof value.isolation !== "string" || !PLUGIN_ISOLATION_MODE_SET.has(value.isolation)))
		addIssue(issues, "manifest.isolation_unsupported", "isolation");

	validatePermissions(value.permissions, issues);
	validatePermissionCoverage(value, issues);
	validateContributions(value.contributes, issues);
	validateDependencies(value.dependencies, value.conflictsWith, issues);
	validateServiceContracts(value.provides, "provides", issues);
	validateServiceContracts(value.requires, "requires", issues);
	validateHosts(value.hosts, issues);
	validateQuotas(value.quotas, issues);
	validateDigest(value.checksum, "checksum", PLUGIN_CHECKSUM_PATTERN, "manifest.checksum_invalid", issues);
	validateDigest(value.signature, "signature", PLUGIN_SIGNATURE_PATTERN, "manifest.signature_invalid", issues);
}

function validatePermissions(value: unknown, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!Array.isArray(value)) {
		addIssue(issues, "manifest.permissions_invalid", "permissions");
		return;
	}
	if (value.length > PLUGIN_MANIFEST_MAX_PERMISSIONS)
		addIssue(issues, "manifest.permissions_too_many", "permissions", { max: PLUGIN_MANIFEST_MAX_PERMISSIONS });

	const entries: readonly unknown[] = value;
	const seen = new Set<string>();
	for (const [index, entry] of entries.entries()) {
		const path = `permissions[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.permission_invalid", path);
			continue;
		}

		const name = entry.name;
		if (!isNonEmptyString(name)) {
			addIssue(issues, "manifest.permission_invalid", `${path}.name`);
			continue;
		}
		if (!PLUGIN_CAPABILITY_SET.has(name)) {
			addIssue(issues, "manifest.permission_unsupported", `${path}.name`, { name });
			continue;
		}
		if (seen.has(name)) addIssue(issues, "manifest.permission_duplicate", `${path}.name`, { name });
		if (!isNonEmptyString(entry.reason)) addIssue(issues, "manifest.permission_reason_empty", `${path}.reason`, { name });
		seen.add(name);
	}
}

/**
 * A manifest at or after `PLUGIN_MANIFEST_PERMISSION_COVERAGE_FIRST_VERSION`
 * needs a permission for every declared capability. Coverage is only
 * reachable after the base capability list and the permissions array passed
 * their shape checks, so a malformed prerequisite is reported once, by its
 * own rule, and does not cascade here.
 */
function validatePermissionCoverage(value: Record<string, unknown>, issues: ManifestIssue[]): void {
	if (!pluginManifestVersionRequiresPermissionCoverage(value.apiVersion)) return;

	const capabilities = stringList(value.capabilities);
	if (capabilities === undefined || capabilities.length === 0) return;

	const permissions = value.permissions;
	if (permissions === undefined) {
		addIssue(issues, "manifest.permissions_required", "permissions");
		return;
	}
	if (!Array.isArray(permissions)) return;

	const granted = new Set<string>();
	for (const entry of permissions) {
		if (isRecord(entry) && isNonEmptyString(entry.name)) granted.add(entry.name);
	}

	for (const capability of capabilities) {
		if (granted.has(capability)) continue;
		addIssue(issues, "manifest.permission_missing", "permissions", { capability });
	}
}

function validateContributions(value: unknown, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!isRecord(value)) {
		addIssue(issues, "manifest.contributions_invalid", "contributes");
		return;
	}

	let total = 0;
	total += validateOperationContributions(value.operations, issues);
	total += validatePlainContributions(value.events, "events", PLUGIN_CONTRIBUTION_LIMITS.events, issues);
	total += validateProviderContributions(value.providers, issues);
	total += validateRouteContributions(value.routes, issues);
	total += validatePlainContributions(value.jobs, "jobs", PLUGIN_CONTRIBUTION_LIMITS.jobs, issues);
	validateUiContribution(value.ui, issues);
	total += validateServiceContributions(value.services, issues);

	// The per-list maxima are the terms of this total, so the server's defensive
	// total can only fire if the shared limits change; kept for parity.
	if (total > PLUGIN_CONTRIBUTION_LIMITS.total)
		addIssue(issues, "manifest.contributions_too_many", "contributes", { max: PLUGIN_CONTRIBUTION_LIMITS.total });
}

function validateContributionList(value: unknown, path: string, max: number, issues: ManifestIssue[]): number {
	if (value === undefined) return 0;
	if (!Array.isArray(value)) {
		addIssue(issues, "manifest.contribution_list_invalid", path);
		return 0;
	}
	if (value.length > max) addIssue(issues, "manifest.contribution_list_too_many", path, { max });

	return value.length;
}

function validateOperationContributions(value: unknown, issues: ManifestIssue[]): number {
	const count = validateContributionList(value, "contributes.operations", PLUGIN_CONTRIBUTION_LIMITS.operations, issues);
	if (!Array.isArray(value)) return count;

	const entries: readonly unknown[] = value;
	const seen = new Set<string>();
	for (const [index, entry] of entries.entries()) {
		const path = `contributes.operations[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.contribution_entry_invalid", path);
			continue;
		}

		const id = entry.id;
		const validId =
			isNonEmptyString(id) && id.length <= PLUGIN_MANIFEST_MAX_ID_LENGTH && PLUGIN_OPERATION_ID_PATTERN.test(id) ? id : undefined;
		if (validId === undefined) addIssue(issues, "manifest.operation_id_invalid", `${path}.id`);

		const phase = entry.phase;
		const validPhase = typeof phase === "string" && PLUGIN_OPERATION_PHASE_SET.has(phase) ? phase : undefined;
		if (validPhase === undefined) addIssue(issues, "manifest.operation_phase_unsupported", `${path}.phase`);

		if (entry.priority !== undefined && !(isFiniteNumber(entry.priority) && Number.isInteger(entry.priority)))
			addIssue(issues, "manifest.operation_priority_invalid", `${path}.priority`);

		if (validId !== undefined && validPhase !== undefined) {
			const key = `${validId}:${validPhase}`;
			if (seen.has(key)) addIssue(issues, "manifest.contribution_duplicate", path);
			seen.add(key);
		}
	}

	return count;
}

function validatePlainContributions(value: unknown, field: "events" | "jobs", max: number, issues: ManifestIssue[]): number {
	const count = validateContributionList(value, `contributes.${field}`, max, issues);
	if (!Array.isArray(value)) return count;

	const entries: readonly unknown[] = value;
	const seen = new Set<string>();
	for (const [index, entry] of entries.entries()) {
		const path = `contributes.${field}[${index}]`;
		if (!isNonEmptyString(entry) || entry.length > PLUGIN_MANIFEST_MAX_ID_LENGTH) {
			addIssue(issues, "manifest.contribution_entry_invalid", path);
			continue;
		}
		if (seen.has(entry)) addIssue(issues, "manifest.contribution_duplicate", path);
		seen.add(entry);
	}

	return count;
}

function validateProviderContributions(value: unknown, issues: ManifestIssue[]): number {
	const count = validateContributionList(value, "contributes.providers", PLUGIN_CONTRIBUTION_LIMITS.providers, issues);
	if (!Array.isArray(value)) return count;

	const entries: readonly unknown[] = value;
	const seen = new Set<string>();
	const kindCounts = new Map<string, number>();
	for (const [index, entry] of entries.entries()) {
		const path = `contributes.providers[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.contribution_entry_invalid", path);
			continue;
		}

		const id = entry.id;
		const validId =
			isNonEmptyString(id) && id.length <= PLUGIN_MANIFEST_MAX_ID_LENGTH && PLUGIN_OPERATION_ID_PATTERN.test(id) ? id : undefined;
		if (validId === undefined) addIssue(issues, "manifest.provider_id_invalid", `${path}.id`);

		const kind = entry.kind;
		const validKind = isProviderKind(kind) ? kind : undefined;
		if (validKind === undefined) addIssue(issues, "manifest.provider_kind_unsupported", `${path}.kind`);

		if (validId === undefined || validKind === undefined) continue;

		const key = `${validId}:${validKind}`;
		if (seen.has(key)) {
			addIssue(issues, "manifest.contribution_duplicate", path);
			continue;
		}
		seen.add(key);

		const kindCount = (kindCounts.get(validKind) ?? 0) + 1;
		kindCounts.set(validKind, kindCount);
		const max = PLUGIN_PROVIDER_KIND_MAXIMA[validKind];
		if (kindCount > max) addIssue(issues, "manifest.provider_kind_limit", "contributes.providers", { kind: validKind, max });
	}

	return count;
}

function validateRouteContributions(value: unknown, issues: ManifestIssue[]): number {
	const count = validateContributionList(value, "contributes.routes", PLUGIN_CONTRIBUTION_LIMITS.routes, issues);
	if (!Array.isArray(value)) return count;

	const entries: readonly unknown[] = value;
	const seen = new Set<string>();
	for (const [index, entry] of entries.entries()) {
		const path = `contributes.routes[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.contribution_entry_invalid", path);
			continue;
		}

		// The server only requires a non-empty method, not membership in
		// PLUGIN_HTTP_METHODS; mirroring it keeps authoring checks non-stricter.
		const method = entry.method;
		const routePath = entry.path;
		const validMethod = isNonEmptyString(method) ? method : undefined;
		const validPath = isNonEmptyString(routePath) && routePath.startsWith("/") ? routePath : undefined;
		if (validMethod === undefined || validPath === undefined) addIssue(issues, "manifest.route_invalid", path);

		const access = entry.access;
		if (!(typeof access === "string" && PLUGIN_ROUTE_ACCESS_LEVEL_SET.has(access)))
			addIssue(issues, "manifest.route_access_unsupported", `${path}.access`);

		if (validMethod !== undefined && validPath !== undefined) {
			const key = `${validMethod.toUpperCase()}:${validPath}`;
			if (seen.has(key)) addIssue(issues, "manifest.contribution_duplicate", path);
			seen.add(key);
		}
	}

	return count;
}

function validateUiContribution(value: unknown, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!(isNonEmptyString(value) && value.startsWith("./"))) addIssue(issues, "manifest.contribution_ui_invalid", "contributes.ui");
}

function validateServiceContributions(value: unknown, issues: ManifestIssue[]): number {
	const count = validateContributionList(value, "contributes.services", PLUGIN_MANIFEST_MAX_SERVICES, issues);
	if (!Array.isArray(value)) return count;

	const entries: readonly unknown[] = value;
	for (const [index, entry] of entries.entries()) {
		const path = `contributes.services[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.service_contract_invalid", path);
			continue;
		}

		const id = entry.id;
		if (!(isNonEmptyString(id) && id.length <= PLUGIN_MANIFEST_MAX_ID_LENGTH && SERVICE_ID_PATTERN.test(id)))
			addIssue(issues, "manifest.service_contract_invalid", `${path}.id`);

		const version = entry.version;
		if (!(isNonEmptyString(version) && version.length <= PLUGIN_MANIFEST_MAX_VERSION_LENGTH))
			addIssue(issues, "manifest.service_contract_invalid", `${path}.version`);
	}

	return count;
}

function validateDependencies(dependencies: unknown, conflictsWith: unknown, issues: ManifestIssue[]): void {
	const dependencyIds = collectDependencyIds(dependencies, issues);
	if (conflictsWith === undefined) return;
	if (!Array.isArray(conflictsWith)) {
		addIssue(issues, "manifest.conflicts_invalid", "conflictsWith");
		return;
	}
	if (conflictsWith.length > PLUGIN_MANIFEST_MAX_CONFLICTS)
		addIssue(issues, "manifest.conflicts_too_many", "conflictsWith", { max: PLUGIN_MANIFEST_MAX_CONFLICTS });

	const entries: readonly unknown[] = conflictsWith;
	const conflictIds = new Set<string>();
	for (const [index, entry] of entries.entries()) {
		const path = `conflictsWith[${index}]`;
		const id = entry;
		if (!isNonEmptyString(id) || id.length > PLUGIN_MANIFEST_MAX_ID_LENGTH || !PLUGIN_ID_PATTERN.test(id)) {
			addIssue(issues, "manifest.conflict_invalid", path);
			continue;
		}
		if (conflictIds.has(id)) addIssue(issues, "manifest.conflict_duplicate", path);
		if (dependencyIds.has(id)) addIssue(issues, "manifest.dependency_conflict_overlap", path);
		conflictIds.add(id);
	}
}

function collectDependencyIds(value: unknown, issues: ManifestIssue[]): Set<string> {
	const ids = new Set<string>();
	if (value === undefined) return ids;
	if (!Array.isArray(value)) {
		addIssue(issues, "manifest.dependencies_invalid", "dependencies");
		return ids;
	}
	if (value.length > PLUGIN_MANIFEST_MAX_DEPENDENCIES)
		addIssue(issues, "manifest.dependencies_too_many", "dependencies", { max: PLUGIN_MANIFEST_MAX_DEPENDENCIES });

	const entries: readonly unknown[] = value;
	for (const [index, entry] of entries.entries()) {
		const path = `dependencies[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.dependency_invalid", path);
			continue;
		}

		const id = entry.id;
		const validId = isNonEmptyString(id) && id.length <= PLUGIN_MANIFEST_MAX_ID_LENGTH && PLUGIN_ID_PATTERN.test(id) ? id : undefined;
		if (validId === undefined) addIssue(issues, "manifest.dependency_invalid", `${path}.id`);

		// Historical server behaviour: a dependency version failure reports the
		// service-contract code, not the dependency code.
		const version = entry.version;
		if (!(isNonEmptyString(version) && version.length <= PLUGIN_MANIFEST_MAX_VERSION_LENGTH))
			addIssue(issues, "manifest.service_contract_invalid", `${path}.version`);

		if (entry.optional !== undefined && typeof entry.optional !== "boolean")
			addIssue(issues, "manifest.dependency_invalid", `${path}.optional`);

		if (validId !== undefined) {
			if (ids.has(validId)) addIssue(issues, "manifest.dependency_duplicate", path);
			ids.add(validId);
		}
	}

	return ids;
}

function validateServiceContracts(value: unknown, field: "provides" | "requires", issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!Array.isArray(value)) {
		addIssue(issues, "manifest.service_contracts_invalid", field);
		return;
	}
	if (value.length > PLUGIN_MANIFEST_MAX_SERVICES)
		addIssue(issues, "manifest.service_contracts_too_many", field, { max: PLUGIN_MANIFEST_MAX_SERVICES });

	const entries: readonly unknown[] = value;
	const seen = new Set<string>();
	for (const [index, entry] of entries.entries()) {
		const path = `${field}[${index}]`;
		if (!isRecord(entry)) {
			addIssue(issues, "manifest.service_contract_invalid", path);
			continue;
		}

		const id = entry.id;
		const validId = isNonEmptyString(id) && id.length <= PLUGIN_MANIFEST_MAX_ID_LENGTH && SERVICE_ID_PATTERN.test(id) ? id : undefined;
		if (validId === undefined) addIssue(issues, "manifest.service_contract_invalid", `${path}.id`);

		const version = entry.version;
		if (!(isNonEmptyString(version) && version.length <= PLUGIN_MANIFEST_MAX_VERSION_LENGTH))
			addIssue(issues, "manifest.service_contract_invalid", `${path}.version`);

		if (validId !== undefined) {
			if (seen.has(validId)) addIssue(issues, "manifest.service_contract_duplicate", path);
			seen.add(validId);
		}
	}
}

function validateHosts(value: unknown, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!Array.isArray(value)) {
		addIssue(issues, "manifest.hosts_invalid", "hosts");
		return;
	}
	if (value.length > PLUGIN_MANIFEST_MAX_HOSTS) addIssue(issues, "manifest.hosts_too_many", "hosts", { max: PLUGIN_MANIFEST_MAX_HOSTS });

	const entries: readonly unknown[] = value;
	for (const [index, host] of entries.entries()) validateHost(host, `hosts[${index}]`, issues);
}

function validateHost(value: unknown, path: string, issues: ManifestIssue[]): void {
	if (!isNonEmptyString(value) || value.length > PLUGIN_MANIFEST_MAX_HOST_LENGTH || value.startsWith("//")) {
		addIssue(issues, "manifest.host_invalid", path);
		return;
	}
	if (value.includes("*")) {
		addIssue(issues, "manifest.host_wildcard_unsupported", path, { host: value });
		return;
	}

	try {
		const url = new URL(value.includes("://") ? value : `https://${value}`);
		if (!HOST_PROTOCOLS.has(url.protocol) || url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
			addIssue(issues, "manifest.host_invalid", path);
			return;
		}
		if (!PLUGIN_HOST_NAME_PATTERN.test(url.hostname)) addIssue(issues, "manifest.host_invalid", path);
	} catch {
		addIssue(issues, "manifest.host_invalid", path);
	}
}

function validateQuotas(value: unknown, issues: ManifestIssue[]): void {
	if (value === undefined) return;
	if (!isRecord(value)) {
		addIssue(issues, "manifest.quotas_invalid", "quotas");
		return;
	}

	for (const [name, max] of Object.entries(PLUGIN_QUOTA_MAX)) {
		const quota = value[name];
		if (quota === undefined) continue;
		if (!(isFiniteNumber(quota) && quota > 0 && quota <= max))
			addIssue(issues, "manifest.quota_invalid", `quotas.${name}`, { field: `quotas.${name}`, max });
	}
}

function validateDigest(
	value: unknown,
	field: "checksum" | "signature",
	pattern: RegExp,
	rule: ManifestRuleId,
	issues: ManifestIssue[],
): void {
	if (value === undefined) return;
	if (!(typeof value === "string" && pattern.test(value))) addIssue(issues, rule, field);
}
