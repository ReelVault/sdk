import { describe, expect, test } from "bun:test";
import { PLUGIN_STORAGE_KEY_PATTERN } from "../common/plugin-runtime-limits";
import contract from "../generated/plugin-contract.json";
import pkg from "../package.json";
import { PLUGIN_EVENT_NAMES } from "../plugin/events";
import type { PluginOperationId } from "../plugin/operations";
import { PLUGIN_OPERATION_CAPABILITIES, PLUGIN_OPERATION_PHASES } from "../plugin/operations";
import {
	PLUGIN_CAPABILITIES,
	PLUGIN_CSP_DIRECTIVES,
	PLUGIN_DIALOG_SIZES,
	PLUGIN_SCHEMA_ACTION_TYPES,
	PLUGIN_SCHEMA_CONDITION_OPS,
	PLUGIN_SCHEMA_FIELD_INPUTS,
	PLUGIN_SCHEMA_NODE_TYPES,
	PLUGIN_SLOT_NAMES,
	PLUGIN_TAB_HOST_NAMES,
} from "../plugin/vocabulary";
import { formatContractJson } from "./lib/format-contract-json";

const TIMESTAMP_KEY = /timestamp|generatedAt|createdAt/i;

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

	test("has stable formatting, no timestamps and the current sdk version", async () => {
		const raw = await Bun.file(new URL("../generated/plugin-contract.json", import.meta.url)).text();
		expect(raw).toBe(formatContractJson(raw));
		expect(raw).toContain('\n\t"manifestApiVersions": [1, 2],');
		expect(raw.endsWith("\n")).toBe(true);
		expect(Object.keys(contract).some((key) => TIMESTAMP_KEY.test(key))).toBe(false);
		expect(contract.sdkVersion).toBe(pkg.version);
		expect(contract.manifestApiVersions).toEqual([1, 2]);
	});
});
