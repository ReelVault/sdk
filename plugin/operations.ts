import type { PluginOperationId, PluginOperationPhase } from "../common/plugin-operations";
import type { UniversalSearchResponse } from "../common/search";
import type { PluginCapabilityName } from "./vocabulary";

export type { PluginOperationId, PluginOperationPhase } from "../common/plugin-operations";

/** One search request as it enters the core search pipeline. */
export interface SearchOperationInput {
	q: string;
	types?: string[] | undefined;
	page?: number | undefined;
	limit?: number | undefined;
	fields?: string | undefined;
}

/**
 * The typed operation catalog. Add an operation here, wrap its core call site
 * with the operation runner, and add a contract test. No other registry edits
 * are required.
 */
/** One scored title entering or leaving a discovery ranking operation. */
export interface RankedDiscoveryItem {
	metadataId: string;
	score: number;
}

export interface RecommendationsRankInput {
	profileId?: string | undefined;
	items: RankedDiscoveryItem[];
}

export interface TrendingRankInput {
	items: RankedDiscoveryItem[];
}

export interface PluginOperationMap {
	"search.query": { input: SearchOperationInput; output: UniversalSearchResponse };
	"recommendations.rank": { input: RecommendationsRankInput; output: RecommendationsRankInput };
	"trending.rank": { input: TrendingRankInput; output: TrendingRankInput };
}

export type PluginOperationInput<TId extends PluginOperationId> = PluginOperationMap[TId]["input"];

export type PluginOperationOutput<TId extends PluginOperationId> = PluginOperationMap[TId]["output"];

export type PluginBeforeHandler<TId extends PluginOperationId> = (
	input: Readonly<PluginOperationInput<TId>>,
) => PluginOperationInput<TId> | undefined | Promise<PluginOperationInput<TId> | undefined>;

export type PluginAfterHandler<TId extends PluginOperationId> = (
	input: Readonly<PluginOperationInput<TId>>,
	output: Readonly<PluginOperationOutput<TId>>,
) => PluginOperationOutput<TId> | undefined | Promise<PluginOperationOutput<TId> | undefined>;

export type PluginAroundHandler<TId extends PluginOperationId> = (
	input: Readonly<PluginOperationInput<TId>>,
	next: () => Promise<PluginOperationOutput<TId>>,
) => PluginOperationOutput<TId> | Promise<PluginOperationOutput<TId>>;

/** The operation interception surface exposed to plugins. */
export interface PluginOperations {
	before<TId extends PluginOperationId>(id: TId, handler: PluginBeforeHandler<TId>): void;
	after<TId extends PluginOperationId>(id: TId, handler: PluginAfterHandler<TId>): void;
	around<TId extends PluginOperationId>(id: TId, handler: PluginAroundHandler<TId>): void;
}

/** Which capability a plugin must declare to intercept an operation. */
export const PLUGIN_OPERATION_CAPABILITIES = {
	"search.query": "searchHooks",
	"recommendations.rank": "discoveryHooks",
	"trending.rank": "discoveryHooks",
} as const satisfies Record<PluginOperationId, PluginCapabilityName>;

/** Which phases an operation exposes. A `before`-only operation never runs `after` handlers. */
export const PLUGIN_OPERATION_PHASES = {
	"search.query": ["before", "around", "after"],
	"recommendations.rank": ["before", "around", "after"],
	"trending.rank": ["before", "around", "after"],
} as const satisfies Record<PluginOperationId, readonly PluginOperationPhase[]>;

/** Every operation phase any operation exposes, in first-seen order (`before`, `around`, `after` today). */
export const PLUGIN_OPERATION_PHASE_LIST: readonly PluginOperationPhase[] = [...new Set(Object.values(PLUGIN_OPERATION_PHASES).flat())];

export const PLUGIN_OPERATION_PHASE_SET: ReadonlySet<string> = new Set(PLUGIN_OPERATION_PHASE_LIST);

/** Stops the operation chain without counting the stop as a plugin failure. */
export class PluginOperationRejection extends Error {
	constructor(message: string) {
		super(message);
		this.name = "PluginOperationRejection";
	}

	toJSON(): Record<string, unknown> {
		return { name: this.name, message: this.message };
	}
}

export function rejectPluginOperation(message: string): never {
	throw new PluginOperationRejection(message);
}
