import { describe, expect, expectTypeOf, test } from "bun:test";
import type { TLiteral } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { type ApprovePluginGrantBody, ApprovePluginGrantBodySchema, PluginGrantViewSchema } from "./plugin-grants";
import {
	PLUGIN_CAPABILITIES,
	PLUGIN_MANIFEST_API_VERSIONS,
	type PluginCapabilityName,
	type PluginManifestApiVersion,
} from "./plugin-runtime-limits";

const literalValues = (schema: { anyOf: Array<{ const: string | number }> }): Array<string | number> =>
	schema.anyOf.map((entry) => entry.const);

type LiteralTuple<Values extends ReadonlyArray<string | number>> = {
	-readonly [Index in keyof Values]: Values[Index] extends string | number ? TLiteral<Values[Index]> : never;
};

type CapabilityLiteralTuple = LiteralTuple<typeof PLUGIN_CAPABILITIES>;

describe("plugin grant schemas", () => {
	test("the approve body capabilities are a literal tuple matching the vocabulary", () => {
		expect(literalValues(PluginGrantViewSchema.properties.apiVersion)).toEqual([...PLUGIN_MANIFEST_API_VERSIONS]);
		expect(literalValues(ApprovePluginGrantBodySchema.properties.capabilities.items)).toEqual([...PLUGIN_CAPABILITIES]);

		expectTypeOf<(typeof PluginGrantViewSchema.static)["apiVersion"]>().toEqualTypeOf<PluginManifestApiVersion>();
		expectTypeOf<(typeof PluginGrantViewSchema.properties.apiVersion)["anyOf"]>().toEqualTypeOf<[TLiteral<1>, TLiteral<2>]>();
		expectTypeOf<(typeof ApprovePluginGrantBodySchema.properties.capabilities.items)["anyOf"]>().toEqualTypeOf<CapabilityLiteralTuple>();
		expectTypeOf<ApprovePluginGrantBody["capabilities"]>().toEqualTypeOf<PluginCapabilityName[] | undefined>();
	});

	test("the grant schemas accept only declared api versions and capabilities", () => {
		for (const capability of PLUGIN_CAPABILITIES) {
			expect(Value.Check(ApprovePluginGrantBodySchema, { capabilities: [capability] }), capability).toBe(true);
		}
		expect(Value.Check(ApprovePluginGrantBodySchema, { capabilities: ["notACapability"] })).toBe(false);
		expect(Value.Check(ApprovePluginGrantBodySchema, { capabilities: "eventHandler" })).toBe(false);

		for (const apiVersion of PLUGIN_MANIFEST_API_VERSIONS) {
			const view = {
				pluginId: "org.example.grants",
				apiVersion,
				capabilities: [],
				permissions: [],
				currentHash: "hash",
				status: "consent_required",
				grant: null,
				actions: { approve: { allowed: true }, revoke: { allowed: false, code: "plugin.consent_not_granted" } },
			};

			expect(Value.Check(PluginGrantViewSchema, view), String(apiVersion)).toBe(true);
		}
		expect(
			Value.Check(PluginGrantViewSchema, {
				pluginId: "org.example.grants",
				apiVersion: 3,
				capabilities: [],
				permissions: [],
				currentHash: "hash",
				status: "consent_required",
				grant: null,
				actions: { approve: { allowed: true }, revoke: { allowed: false, code: "plugin.consent_not_granted" } },
			}),
		).toBe(false);
	});
});
