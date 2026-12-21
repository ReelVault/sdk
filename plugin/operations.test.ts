import { describe, expect, test } from "bun:test";

import type { UniversalSearchResponse } from "../common";
import { PluginOperationPhaseSchema } from "../common/plugin-operations";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import {
	PLUGIN_OPERATION_CAPABILITIES,
	PLUGIN_OPERATION_PHASE_LIST,
	PLUGIN_OPERATION_PHASE_SET,
	PLUGIN_OPERATION_PHASES,
	type PluginAfterHandler,
	type PluginAroundHandler,
	type PluginBeforeHandler,
	type PluginOperationId,
	type PluginOperationInput,
	type PluginOperationOutput,
	type PluginOperationPhase,
	PluginOperationRejection,
	type RecommendationsRankInput,
	rejectPluginOperation,
	type SearchOperationInput,
	type TrendingRankInput,
} from "./operations";
import type { PluginCapabilityName } from "./vocabulary";

/**
 * Handler and catalog probes are checked by `bun run check-types`; the expected
 * literals catch a probe that silently stops discriminating between shapes.
 */
type Before = PluginBeforeHandler<"search.query">;
type After = PluginAfterHandler<"search.query">;
type Around = PluginAroundHandler<"search.query">;
type Capability = (typeof PLUGIN_OPERATION_CAPABILITIES)["search.query"];
type Phases = (typeof PLUGIN_OPERATION_PHASES)["search.query"][number];
type RankBefore = PluginBeforeHandler<"recommendations.rank">;
type RankAfter = PluginAfterHandler<"trending.rank">;
type RankCapability = (typeof PLUGIN_OPERATION_CAPABILITIES)["recommendations.rank"];
type TrendingCapability = (typeof PLUGIN_OPERATION_CAPABILITIES)["trending.rank"];
type RankPhases = (typeof PLUGIN_OPERATION_PHASES)["recommendations.rank"][number];

const _operationProbes: [
	IsAssignable<SearchOperationInput, PluginOperationInput<"search.query">>,
	IsAssignable<{ q: number }, PluginOperationInput<"search.query">>,
	IsAssignable<UniversalSearchResponse, PluginOperationOutput<"search.query">>,
	IsAssignable<{ data: [] }, PluginOperationOutput<"search.query">>,
	IsAssignable<(input: SearchOperationInput) => SearchOperationInput, Before>,
	IsAssignable<(input: SearchOperationInput) => string, Before>,
	IsAssignable<(input: SearchOperationInput, output: UniversalSearchResponse) => UniversalSearchResponse, After>,
	IsAssignable<(input: SearchOperationInput, output: UniversalSearchResponse) => SearchOperationInput, After>,
	IsAssignable<(input: SearchOperationInput, next: () => Promise<UniversalSearchResponse>) => Promise<UniversalSearchResponse>, Around>,
	IsAssignable<(input: SearchOperationInput, next: () => Promise<UniversalSearchResponse>) => SearchOperationInput, Around>,
	IsAssignable<Capability, PluginCapabilityName>,
	IsAssignable<"searchHooks", Capability>,
	IsAssignable<"metadataProvider", Capability>,
	IsAssignable<"before", Phases>,
	IsAssignable<"around", Phases>,
	IsAssignable<"after", Phases>,
	IsAssignable<"during", Phases>,
	IsAssignable<"search.query", PluginOperationId>,
	IsAssignable<"unknown.operation", PluginOperationId>,
	IsAssignable<RecommendationsRankInput, PluginOperationInput<"recommendations.rank">>,
	IsAssignable<{ profileId: number; items: [] }, PluginOperationInput<"recommendations.rank">>,
	IsAssignable<TrendingRankInput, PluginOperationOutput<"trending.rank">>,
	IsAssignable<{ profileId: "p" }, PluginOperationInput<"trending.rank">>,
	IsAssignable<(input: RecommendationsRankInput) => RecommendationsRankInput, RankBefore>,
	IsAssignable<(input: RecommendationsRankInput) => string, RankBefore>,
	IsAssignable<(input: TrendingRankInput, output: TrendingRankInput) => TrendingRankInput, RankAfter>,
	IsAssignable<RankCapability, PluginCapabilityName>,
	IsAssignable<"discoveryHooks", RankCapability>,
	IsAssignable<"searchHooks", RankCapability>,
	IsAssignable<TrendingCapability, PluginCapabilityName>,
	IsAssignable<"before", RankPhases>,
	IsAssignable<"after", RankPhases>,
	IsAssignable<"during", RankPhases>,
	IsAssignable<"recommendations.rank", PluginOperationId>,
	IsAssignable<"trending.rank", PluginOperationId>,
	// The schema static must stay the exact phase literal union: a widened
	// `string` fails the third probe, a collapsed `never` fails the rest.
	IsAssignable<PluginOperationPhase, "before" | "around" | "after">,
	IsAssignable<"before" | "around" | "after", PluginOperationPhase>,
	IsAssignable<string, PluginOperationPhase>,
	IsAssignable<"before", PluginOperationPhase>,
] = [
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
	false,
	true,
	true,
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
	false,
	true,
	true,
	true,
	false,
	true,
	true,
	true,
	true,
	false,
	true,
];

describe("operation catalog", () => {
	test("search.query requires searchHooks and exposes before, around and after", () => {
		expect(PLUGIN_OPERATION_CAPABILITIES["search.query"]).toBe("searchHooks");
		expect(PLUGIN_OPERATION_PHASES["search.query"]).toEqual(["before", "around", "after"]);
	});

	test("discovery rank operations require discoveryHooks and expose all three phases", () => {
		expect(PLUGIN_OPERATION_CAPABILITIES["recommendations.rank"]).toBe("discoveryHooks");
		expect(PLUGIN_OPERATION_CAPABILITIES["trending.rank"]).toBe("discoveryHooks");
		expect(PLUGIN_OPERATION_PHASES["recommendations.rank"]).toEqual(["before", "around", "after"]);
		expect(PLUGIN_OPERATION_PHASES["trending.rank"]).toEqual(["before", "around", "after"]);
	});

	test("the flat phase list and set are the union of the per-operation phases", () => {
		expect(PLUGIN_OPERATION_PHASE_LIST).toEqual(["before", "around", "after"]);
		expect([...PLUGIN_OPERATION_PHASE_SET]).toEqual(["before", "around", "after"]);
		expect(PLUGIN_OPERATION_PHASE_SET.has("during")).toBe(false);
	});

	test("the phase schema union is exactly the shared phase list, in order", () => {
		expect(PluginOperationPhaseSchema.$id).toBe("PluginOperationPhase");
		expect(PluginOperationPhaseSchema.anyOf.map((option) => ({ const: option.const, type: option.type }))).toEqual([
			{ const: "before", type: "string" },
			{ const: "around", type: "string" },
			{ const: "after", type: "string" },
		]);
		const schemaValues = PluginOperationPhaseSchema.anyOf.map((option) => option.const);
		expect(schemaValues).toEqual(["before", "around", "after"]);
		expect(schemaValues).toEqual([...PLUGIN_OPERATION_PHASE_LIST]);
		for (const phases of Object.values(PLUGIN_OPERATION_PHASES)) {
			expect([...phases]).toEqual([...PLUGIN_OPERATION_PHASE_LIST]);
		}
	});

	test("rejecting an operation throws a distinguishable rejection", () => {
		expect(() => rejectPluginOperation("no matches")).toThrow(PluginOperationRejection);
	});

	test("a rejection serializes its name and message for structured loggers", () => {
		const error = new PluginOperationRejection("no matches");

		expect(error.toJSON()).toEqual({ name: "PluginOperationRejection", message: "no matches" });
		expect(JSON.stringify(error)).toBe('{"name":"PluginOperationRejection","message":"no matches"}');
	});
});
