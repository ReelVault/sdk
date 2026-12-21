import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginSchemaAction, PluginSchemaCondition, PluginSchemaField, PluginSchemaNode } from "./ui-node.types";
import {
	PLUGIN_SCHEMA_ACTION_TYPES,
	PLUGIN_SCHEMA_CONDITION_OPS,
	PLUGIN_SCHEMA_FIELD_INPUTS,
	PLUGIN_SCHEMA_NODE_TYPES,
	type PluginSchemaActionType,
	type PluginSchemaConditionOp,
	type PluginSchemaFieldInput,
	type PluginSchemaNodeType,
} from "./vocabulary";

/**
 * The `plugin/vocabulary.ts` arrays are the single source for the UI schema
 * unions: each exported type is derived from its array, and the node/action
 * shapes in `ui-node.types.ts` cover exactly the vocabulary entries. Adding
 * a vocabulary entry without a matching node/action shape (or removing one)
 * fails these probes at `bun run check-types`.
 */
type ExpectedNodeType =
	| "field"
	| "stack"
	| "row"
	| "grid"
	| "card"
	| "section"
	| "tabs"
	| "separator"
	| "heading"
	| "text"
	| "code"
	| "badge"
	| "alert"
	| "button"
	| "stats"
	| "table"
	| "list"
	| "embed"
	| "empty"
	| "foreach"
	| "if";
type ExpectedFieldInput = "text" | "textarea" | "number" | "select" | "switch" | "checkbox" | "secret" | "date";
type ExpectedConditionOp = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "contains" | "truthy" | "falsy";
type ExpectedActionType = "submit" | "call" | "delete" | "navigate" | "openDialog" | "close" | "toast" | "refresh";

const _vocabProbes: [
	IsAssignable<PluginSchemaNodeType, (typeof PLUGIN_SCHEMA_NODE_TYPES)[number]>,
	IsAssignable<(typeof PLUGIN_SCHEMA_NODE_TYPES)[number], PluginSchemaNodeType>,
	IsAssignable<PluginSchemaNodeType, ExpectedNodeType>,
	IsAssignable<ExpectedNodeType, PluginSchemaNodeType>,
	IsAssignable<PluginSchemaNode["type"], PluginSchemaNodeType>,
	IsAssignable<PluginSchemaNodeType, PluginSchemaNode["type"]>,
	IsAssignable<PluginSchemaFieldInput, (typeof PLUGIN_SCHEMA_FIELD_INPUTS)[number]>,
	IsAssignable<(typeof PLUGIN_SCHEMA_FIELD_INPUTS)[number], PluginSchemaFieldInput>,
	IsAssignable<PluginSchemaFieldInput, ExpectedFieldInput>,
	IsAssignable<ExpectedFieldInput, PluginSchemaFieldInput>,
	IsAssignable<PluginSchemaField["input"], PluginSchemaFieldInput>,
	IsAssignable<PluginSchemaFieldInput, PluginSchemaField["input"]>,
	IsAssignable<PluginSchemaConditionOp, (typeof PLUGIN_SCHEMA_CONDITION_OPS)[number]>,
	IsAssignable<(typeof PLUGIN_SCHEMA_CONDITION_OPS)[number], PluginSchemaConditionOp>,
	IsAssignable<PluginSchemaConditionOp, ExpectedConditionOp>,
	IsAssignable<ExpectedConditionOp, PluginSchemaConditionOp>,
	IsAssignable<PluginSchemaCondition["op"], PluginSchemaConditionOp>,
	IsAssignable<PluginSchemaConditionOp, PluginSchemaCondition["op"]>,
	IsAssignable<PluginSchemaActionType, (typeof PLUGIN_SCHEMA_ACTION_TYPES)[number]>,
	IsAssignable<(typeof PLUGIN_SCHEMA_ACTION_TYPES)[number], PluginSchemaActionType>,
	IsAssignable<PluginSchemaActionType, ExpectedActionType>,
	IsAssignable<ExpectedActionType, PluginSchemaActionType>,
	IsAssignable<PluginSchemaAction["type"], PluginSchemaActionType>,
	IsAssignable<PluginSchemaActionType, PluginSchemaAction["type"]>,
] = [
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
	true,
];

describe("plugin UI schema vocabulary", () => {
	test("exported arrays keep their exact members and order", () => {
		expect([...PLUGIN_SCHEMA_NODE_TYPES]).toEqual([
			"field",
			"stack",
			"row",
			"grid",
			"card",
			"section",
			"tabs",
			"separator",
			"heading",
			"text",
			"code",
			"badge",
			"alert",
			"button",
			"stats",
			"table",
			"list",
			"embed",
			"empty",
			"foreach",
			"if",
		]);
		expect([...PLUGIN_SCHEMA_FIELD_INPUTS]).toEqual(["text", "textarea", "number", "select", "switch", "checkbox", "secret", "date"]);
		expect([...PLUGIN_SCHEMA_CONDITION_OPS]).toEqual(["eq", "neq", "gt", "gte", "lt", "lte", "contains", "truthy", "falsy"]);
		expect([...PLUGIN_SCHEMA_ACTION_TYPES]).toEqual(["submit", "call", "delete", "navigate", "openDialog", "close", "toast", "refresh"]);
	});

	test("no ui-schema re-export shim remains", () => {
		expect(existsSync(join(import.meta.dir, "ui-schema.ts"))).toBe(false);
		const tsdown = readFileSync(join(import.meta.dir, "..", "tsdown.config.ts"), "utf8");
		expect(tsdown).not.toContain("ui-schema");
	});
});
