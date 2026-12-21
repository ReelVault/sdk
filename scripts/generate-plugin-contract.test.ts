import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import {
	PLUGIN_MANIFEST_API_VERSION_RECORDS,
	PLUGIN_MANIFEST_API_VERSIONS,
	PLUGIN_STORAGE_KEY_PATTERN,
} from "../common/plugin-runtime-limits";
import contract from "../generated/plugin-contract.json";
import { PLUGIN_EVENT_NAMES } from "../plugin/events";
import type { PluginOperationId } from "../plugin/operations";
import { PLUGIN_OPERATION_CAPABILITIES, PLUGIN_OPERATION_PHASES } from "../plugin/operations";
import { PLUGIN_UI_PROTOCOL_VERSION, PLUGIN_UI_PROTOCOL_VERSION_RECORD } from "../plugin/ui-host";
import {
	PLUGIN_CAPABILITIES,
	PLUGIN_CSP_DIRECTIVES,
	PLUGIN_DIALOG_SIZES,
	PLUGIN_PROVIDER_KIND_RECORDS,
	PLUGIN_PROVIDER_KINDS,
	PLUGIN_SCHEMA_ACTION_TYPES,
	PLUGIN_SCHEMA_CONDITION_OPS,
	PLUGIN_SCHEMA_FIELD_INPUTS,
	PLUGIN_SCHEMA_NODE_TYPES,
	PLUGIN_SLOT_NAMES,
	PLUGIN_TAB_HOST_NAMES,
} from "../plugin/vocabulary";
import { formatContractJson } from "./lib/format-contract-json";

const TIMESTAMP_KEY = /timestamp|generatedAt|createdAt/i;

/**
 * Literal spellings of the manifest version set in a manifest context, plus
 * hard-coded comparisons against a version literal: the records in
 * `common/plugin-runtime-limits.ts` are the only allowed source for both the
 * accepted set (`PLUGIN_MANIFEST_API_VERSIONS` / `isPluginManifestApiVersion`)
 * and the per-version semantics (`pluginManifestVersionRequiresPermissionCoverage`).
 * Manifest-only patterns, so unrelated unions such as a grid column count stay
 * out of it.
 */
const MANIFEST_VERSION_LITERAL_PATTERNS = [
	/\[\s*1\s*,\s*2\s*(?:,\s*\d+\s*)?\]/,
	/apiVersion[^;\n]{0,60}\b1\s*\|\s*2\b/,
	/ApiVersion\s*=\s*[^;\n]{0,30}\b1\s*\|\s*2\b/,
	/apiVersion[^;\n]{0,80}t\.Literal\(\s*1\s*\)[\s\S]{0,40}t\.Literal\(\s*2\s*\)/,
	/(?:apiVersion|ManifestVersion)[^;\n]{0,40}(?:===|!==|>=|<=|>|<)\s*\d/,
	/\b\d+\s*(?:===|!==)\s*[^;\n]{0,40}(?:apiVersion|ManifestVersion)/,
	/[Vv]ersion[^;\n]{0,40}!==\s*\d[^\n;]{0,60}&&[^\n;]{0,40}!==\s*\d/,
];

async function collectTypeScriptFiles(directory: string): Promise<string[]> {
	const entries = await readdir(directory, { withFileTypes: true });
	const files: string[] = [];

	for (const entry of entries) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) files.push(...(await collectTypeScriptFiles(path)));
		else if (entry.name.endsWith(".ts")) files.push(path);
	}

	return files;
}

describe("generated plugin contract", () => {
	test("mirrors the runtime event, capability and operation registries", () => {
		expect(contract.events).toEqual([...PLUGIN_EVENT_NAMES]);
		expect(new Set(PLUGIN_EVENT_NAMES).size).toBe(PLUGIN_EVENT_NAMES.length);
		expect(contract.capabilities).toEqual([...PLUGIN_CAPABILITIES]);
		expect(contract.operations).toEqual(
			Object.keys(PLUGIN_OPERATION_CAPABILITIES)
				.filter((id): id is PluginOperationId => id in PLUGIN_OPERATION_CAPABILITIES)
				.map((id) => ({
					id,
					capability: PLUGIN_OPERATION_CAPABILITIES[id],
					phases: [...PLUGIN_OPERATION_PHASES[id]],
				})),
		);
	});

	test("mirrors the UI vocabulary and runtime limits", () => {
		expect(contract.slots).toEqual([...PLUGIN_SLOT_NAMES]);
		expect(contract.tabHosts).toEqual([...PLUGIN_TAB_HOST_NAMES]);
		expect(contract.dialogSizes).toEqual([...PLUGIN_DIALOG_SIZES]);
		expect(contract.cspDirectives).toEqual([...PLUGIN_CSP_DIRECTIVES]);
		expect(contract.schemaNodeTypes).toEqual([...PLUGIN_SCHEMA_NODE_TYPES]);
		expect(contract.schemaFieldInputs).toEqual([...PLUGIN_SCHEMA_FIELD_INPUTS]);
		expect(contract.schemaConditionOps).toEqual([...PLUGIN_SCHEMA_CONDITION_OPS]);
		expect(contract.schemaActionTypes).toEqual([...PLUGIN_SCHEMA_ACTION_TYPES]);
		expect(contract.limits.storageKeyPattern).toBe(PLUGIN_STORAGE_KEY_PATTERN.source);
	});

	test("carries the version records, including the deprecated provider kinds", () => {
		expect(contract.manifestApiVersions).toEqual([...PLUGIN_MANIFEST_API_VERSIONS]);
		expect(contract.manifestApiVersionRecords).toEqual(PLUGIN_MANIFEST_API_VERSION_RECORDS.map((record) => ({ ...record })));
		expect(contract.providerKinds).toEqual([...PLUGIN_PROVIDER_KINDS]);
		expect(contract.providerKindRecords).toEqual(PLUGIN_PROVIDER_KIND_RECORDS.map((record) => ({ ...record })));
		expect(contract.providerKindRecords.find((record) => record.value === "search")).toEqual({
			value: "search",
			since: "1.4.0",
			deprecated: "1.7.0",
			removedIn: "2.0.0",
		});
		expect(contract.providerKindRecords.find((record) => record.value === "discovery")).toEqual({
			value: "discovery",
			since: "1.4.0",
			deprecated: "1.7.0",
			removedIn: "2.0.0",
		});
		expect(contract.uiProtocolVersion).toBe(PLUGIN_UI_PROTOCOL_VERSION);
		expect(contract.uiProtocolVersionRecord).toEqual({ ...PLUGIN_UI_PROTOCOL_VERSION_RECORD });
	});

	test("manifest api versions have a single literal source in common/plugin-runtime-limits", async () => {
		const projectRoot = join(import.meta.dir, "..");
		const recordsPath = join(projectRoot, "common/plugin-runtime-limits.ts");
		const scanned = [
			...(await collectTypeScriptFiles(join(projectRoot, "plugin"))),
			...(await collectTypeScriptFiles(join(projectRoot, "common"))),
			...(await collectTypeScriptFiles(join(projectRoot, "testing"))),
			join(projectRoot, "scripts/generate-plugin-contract.ts"),
		].filter((path) => path !== recordsPath && !path.endsWith(".test.ts"));
		const offenders: string[] = [];

		for (const path of scanned) {
			const source = await readFile(path, "utf8");
			if (MANIFEST_VERSION_LITERAL_PATTERNS.some((pattern) => pattern.test(source))) offenders.push(relative(projectRoot, path));
		}

		expect(offenders).toEqual([]);
	});

	test("has stable formatting, no timestamps and no sdk version", async () => {
		const raw = await Bun.file(new URL("../generated/plugin-contract.json", import.meta.url)).text();
		expect(raw).toBe(formatContractJson(raw));
		expect(raw).toContain('\n\t"manifestApiVersions": [1, 2],');
		expect(raw.endsWith("\n")).toBe(true);
		expect(Object.keys(contract).some((key) => TIMESTAMP_KEY.test(key))).toBe(false);
		expect("sdkVersion" in contract).toBe(false);
		expect(contract.manifestApiVersions).toEqual([1, 2]);
	});
});
