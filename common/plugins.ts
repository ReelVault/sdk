import { ResourceActionsSchema } from "./contract/actions";
import { type BulkItemResult, BulkItemResultSchemaWith, type BulkResult, BulkResultSchemaWith } from "./contract/bulk";
import { ErrorCodeSchema } from "./errors";
import { PluginGrantViewSchema } from "./plugin-grants";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const PluginLifecycleStateSchema = t.Union(
	[
		t.Literal("discovered"),
		t.Literal("validated"),
		t.Literal("resolved"),
		t.Literal("initialized"),
		t.Literal("enabled"),
		t.Literal("disabled"),
		t.Literal("failed"),
		t.Literal("unloaded"),
	],
	{ $id: "PluginLifecycleState" },
);

export type PluginLifecycleState = typeof PluginLifecycleStateSchema.static;

export const PluginLoadPhaseSchema = t.Union(
	[
		t.Literal("manifest"),
		t.Literal("config"),
		t.Literal("entry"),
		t.Literal("import"),
		t.Literal("setup"),
		t.Literal("initialization"),
		t.Literal("activation"),
	],
	{ $id: "PluginLoadPhase" },
);

export type PluginLoadPhase = typeof PluginLoadPhaseSchema.static;

/**
 * How a plugin's code is hosted at runtime: in the server process, or in a
 * killable Worker of its own. A server-owned fact, not a client preference.
 */
export const PluginRuntimeModeSchema = t.Union([t.Literal("in-process"), t.Literal("worker")], { $id: "PluginRuntimeMode" });

export type PluginRuntimeMode = typeof PluginRuntimeModeSchema.static;

/** A safe administrative view of one plugin runtime, with no configuration values. */
export const PluginRuntimeStatusSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		version: t.String(),
		description: t.Optional(t.String()),
		state: PluginLifecycleStateSchema,
		providers: t.Integer({ minimum: 0 }),
		subtitleProviders: t.Integer({ minimum: 0 }),
		jobs: t.Integer({ minimum: 0 }),
		/** How the plugin's code is hosted; absent while the plugin has no runtime (never loaded, disabled, failed before import). */
		runtimeMode: t.Optional(PluginRuntimeModeSchema),
		/** Stable code of the failure (for example `plugin.manifest_invalid`); translate this, not a message. */
		errorCode: t.Optional(ErrorCodeSchema),
		failurePhase: t.Optional(PluginLoadPhaseSchema),
	},
	{ $id: "PluginRuntimeStatus" },
);

export type PluginRuntimeStatus = typeof PluginRuntimeStatusSchema.static;

/** Administrator view of one plugin: the runtime status plus what the server found on disk for it. */
export const PluginAdminStatusSchema = t.Object(
	{
		...PluginRuntimeStatusSchema.properties,
		/**
		 * Stable code (`plugin.config_unreadable`) when the plugin's `config.json` exists but cannot be read.
		 * The plugin then runs on its defaults, so an absent value here is not the same as a saved one.
		 */
		configReadError: t.Optional(ErrorCodeSchema),
		/** Capabilities the plugin's manifest declares; empty when the manifest cannot be read. */
		capabilities: t.Array(t.String()),
		/** Installer-managed plugins only: when the installed package was written. */
		installedAt: t.Optional(WireTimestamp),
		/** Installer-managed plugins only: where the package came from (`upload` or a catalog reference). */
		source: t.Optional(t.String()),
		/**
		 * Installer-managed plugins only: the package on disk matched its recorded integrity at the last check
		 * (server start or install). A mismatch found at start is reported until the plugin is installed again.
		 */
		integrityOk: t.Optional(t.Boolean()),
		/** Installer-managed plugins only: the administrator refuses the CSP sources the manifest declares. */
		cspDisabled: t.Optional(t.Boolean()),
		/** Installer-managed plugins only: the installed version is kept, so catalog updates are not offered. */
		pinned: t.Optional(t.Boolean()),
		/** An enabled catalog offers a newer version of this plugin. */
		updateAvailable: t.Boolean(),
		/**
		 * Successful reloads since server start. Bun's ESM cache never releases a plugin's module graph,
		 * so every reload retains memory until the process restarts.
		 */
		reloadCount: t.Integer({ minimum: 0 }),
		/** Server-owned policy: the retained module graphs of this plugin justify a restart. A client only displays it. */
		restartRecommended: t.Boolean(),
		/** Server-owned policy for manage/install/rollback; `state` already carries the lifecycle state. */
		actions: t.Optional(ResourceActionsSchema),
	},
	{ $id: "PluginAdminStatus" },
);

export type PluginAdminStatus = typeof PluginAdminStatusSchema.static;
export const PluginContributionSummaryRoutesItemSchema = t.Object(
	{
		method: t.String(),
		path: t.String(),
		access: t.String(),
	},
	{ $id: "PluginContributionSummaryRoutesItem" },
);

export type PluginContributionSummaryRoutesItem = typeof PluginContributionSummaryRoutesItemSchema.static;

export const PluginContributionSummaryOperationsItemSchema = t.Object(
	{
		id: t.String(),
		phase: t.String(),
	},
	{ $id: "PluginContributionSummaryOperationsItem" },
);

export type PluginContributionSummaryOperationsItem = typeof PluginContributionSummaryOperationsItemSchema.static;

export const PluginContributionSummaryProvidersItemSchema = t.Object(
	{
		id: t.String(),
		kind: t.String(),
	},
	{ $id: "PluginContributionSummaryProvidersItem" },
);

export type PluginContributionSummaryProvidersItem = typeof PluginContributionSummaryProvidersItemSchema.static;

export const PluginContributionSummaryServicesItemSchema = t.Object(
	{
		id: t.String(),
		version: t.String(),
	},
	{ $id: "PluginContributionSummaryServicesItem" },
);

export type PluginContributionSummaryServicesItem = typeof PluginContributionSummaryServicesItemSchema.static;

/** One declared or runtime contribution set of a plugin. */
export const PluginContributionSummarySchema = t.Object(
	{
		routes: t.Array(PluginContributionSummaryRoutesItemSchema),
		events: t.Array(t.String()),
		jobs: t.Array(t.String()),
		operations: t.Array(PluginContributionSummaryOperationsItemSchema),
		providers: t.Array(PluginContributionSummaryProvidersItemSchema),
		services: t.Array(PluginContributionSummaryServicesItemSchema),
		hooks: t.Array(t.String()),
		accessPolicies: t.Array(t.String()),
	},
	{ $id: "PluginContributionSummary" },
);

export type PluginContributionSummary = typeof PluginContributionSummarySchema.static;

/** Live resource use against the manifest's declared ceilings. */
export const PluginQuotaUsageSchema = t.Object(
	{
		storageBytes: t.Number(),
		/** Requests consumed in the current one-minute window. */
		httpRequests: t.Number(),
		/** Seconds until the HTTP window resets; absent until the first request starts a window. */
		httpResetSeconds: t.Optional(t.Number()),
	},
	{ $id: "PluginQuotaUsage" },
);

export type PluginQuotaUsage = typeof PluginQuotaUsageSchema.static;
export const PluginContributionsViewQuotasDeclaredSchema = t.Object(
	{
		storageBytes: t.Optional(t.Number()),
		httpRequestsPerMinute: t.Optional(t.Number()),
		cpuMsPerCall: t.Optional(t.Number()),
		memoryBytes: t.Optional(t.Number()),
	},
	{ $id: "PluginContributionsViewQuotasDeclared" },
);

export type PluginContributionsViewQuotasDeclared = typeof PluginContributionsViewQuotasDeclaredSchema.static;

export const PluginContributionsViewQuotasSchema = t.Object(
	{
		declared: t.Optional(PluginContributionsViewQuotasDeclaredSchema),
		usage: PluginQuotaUsageSchema,
	},
	{ $id: "PluginContributionsViewQuotas" },
);

export type PluginContributionsViewQuotas = typeof PluginContributionsViewQuotasSchema.static;

/** Read-only admin view: what the manifest promises, what the runtime registered, and quota use. */
export const PluginContributionsViewSchema = t.Object(
	{
		declared: PluginContributionSummarySchema,
		runtime: PluginContributionSummarySchema,
		quotas: PluginContributionsViewQuotasSchema,
	},
	{ $id: "PluginContributionsView" },
);

export type PluginContributionsView = typeof PluginContributionsViewSchema.static;

/** Plain text, or a locale map such as `{ en: "Language", pl: "Język" }`, the same as plugin UI text. */
export const PluginLocalizedTextSchema = t.Union([t.String(), t.Record(t.String(), t.String())], { $id: "PluginLocalizedText" });

export type PluginLocalizedText = typeof PluginLocalizedTextSchema.static;

export const PluginConfigFieldOptionSchema = t.Object(
	{
		label: PluginLocalizedTextSchema,
		value: t.Union([t.String(), t.Number()]),
	},
	{ $id: "PluginConfigFieldOption" },
);

/** A string field's pattern as plain data — the `RegExp` itself cannot cross to the admin form. */
export const PluginConfigFieldPatternSchema = t.Object(
	{
		source: t.String(),
		flags: t.String(),
	},
	{ $id: "PluginConfigFieldPattern" },
);

export const PluginConfigFieldSchema = t.Object(
	{
		name: t.String(),
		type: t.Union([t.Literal("string"), t.Literal("number"), t.Literal("boolean"), t.Literal("select"), t.Literal("secret")]),
		label: PluginLocalizedTextSchema,
		description: t.Optional(PluginLocalizedTextSchema),
		default: t.Optional(t.Unknown()),
		required: t.Optional(t.Boolean()),
		/** Secret fields only: whether a value is stored. The value itself is never returned. */
		hasValue: t.Optional(t.Boolean()),
		min: t.Optional(t.Number()),
		max: t.Optional(t.Number()),
		step: t.Optional(t.Number()),
		minLength: t.Optional(t.Integer({ minimum: 0 })),
		maxLength: t.Optional(t.Integer({ minimum: 0 })),
		pattern: t.Optional(PluginConfigFieldPatternSchema),
		options: t.Optional(t.Array(PluginConfigFieldOptionSchema)),
	},
	{ $id: "PluginConfigField" },
);

/** Redacted plugin configuration values exposed to administrators. */
export const PluginConfigDetailsSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		version: t.String(),
		description: t.Optional(t.String()),
		config: t.Record(t.String(), t.Unknown()),
		fields: t.Array(PluginConfigFieldSchema),
	},
	{ $id: "PluginConfigDetails" },
);

export type PluginConfigDetails = typeof PluginConfigDetailsSchema.static;

/** The `include` values `GET /admin/plugins/:id` accepts; every fragment is off by default. */
export const PLUGIN_INCLUDES = ["contributions", "config", "grant"] as const;

export type PluginInclude = (typeof PLUGIN_INCLUDES)[number];

/** Query of `GET /admin/plugins/:id`: the core row always rides in full; `include` adds the named fragments. */
export interface PluginByIdQuery {
	include?: PluginInclude[] | undefined;
}

/**
 * `GET /admin/plugins/:id` response: the frozen core row always, and each
 * `include` fragment — what the plugin contributes (`contributions`), its
 * redacted configuration (`config`) or its consent view (`grant`) — only
 * when its value was requested.
 */
export const PluginByIdResponseSchema = t.Composite(
	[
		PluginAdminStatusSchema,
		t.Object({
			contributions: t.Optional(PluginContributionsViewSchema),
			config: t.Optional(PluginConfigDetailsSchema),
			grant: t.Optional(PluginGrantViewSchema),
		}),
	],
	{ $id: "PluginByIdResponse" },
);

export type PluginByIdResponse = typeof PluginByIdResponseSchema.static;

export const UpdatePluginConfigBodySchema = t.Record(t.String(), t.Unknown(), { $id: "UpdatePluginConfigBody" });

/** Enables or disables several plugins in one request. */
export const PluginBulkStateBodySchema = t.Object(
	{
		ids: t.Array(t.String({ maxLength: 128 }), { minItems: 1, maxItems: 100 }),
		patch: t.Object({ enabled: t.Boolean() }, { $id: "PluginBulkStatePatch" }),
	},
	{ $id: "PluginBulkStateBody" },
);

export type PluginBulkStateBody = typeof PluginBulkStateBodySchema.static;
/** One plugin's bulk outcome; `error` carries the failure message alongside the stable `code`. */
export const PluginBulkStateItemSchema = BulkItemResultSchemaWith({ error: t.Optional(t.String()) }, "PluginBulkStateItem");

export type PluginBulkStateItem = BulkItemResult & { error?: string };

/** One outcome per requested plugin, in request order. A failure does not stop the others. */
export const PluginBulkStateResultSchema = BulkResultSchemaWith(PluginBulkStateItemSchema, {}, "PluginBulkStateResult");

export type PluginBulkStateResult = Omit<BulkResult, "results"> & { results: PluginBulkStateItem[] };

/** Partial update of one plugin: any combination of the three settings, at least one. */
export const UpdatePluginBodySchema = t.Object(
	{
		/** Loads (`true`) or unloads (`false`) the plugin. */
		enabled: t.Optional(t.Boolean()),
		/** Keeps (`true`) or releases (`false`) the installed version. */
		pinned: t.Optional(t.Boolean()),
		/** Allows (`true`) or refuses (`false`) the CSP sources the plugin's manifest declares. */
		cspEnabled: t.Optional(t.Boolean()),
	},
	{ $id: "UpdatePluginBody", minProperties: 1 },
);

export type UpdatePluginBody = typeof UpdatePluginBodySchema.static;

/** Restores the defaults for the listed fields, or for every stored value when `keys` is omitted. */
export const ResetPluginConfigBodySchema = t.Object(
	{
		keys: t.Optional(t.Array(t.String({ maxLength: 128 }), { maxItems: 256 })),
	},
	{ $id: "ResetPluginConfigBody" },
);

export type ResetPluginConfigBody = typeof ResetPluginConfigBodySchema.static;

/**
 * A plugin configuration as exported by an administrator. Secret fields are never part of an export,
 * and an import ignores them, so a file can be moved between installations without moving credentials.
 */
export const PluginConfigExportSchema = t.Object(
	{
		format: t.Literal("reelvault.plugin-config"),
		formatVersion: t.Literal(1),
		pluginId: t.String(),
		values: t.Record(t.String(), t.Unknown()),
	},
	{ $id: "PluginConfigExport" },
);

export type PluginConfigExport = typeof PluginConfigExportSchema.static;

/** Kind of UI contribution an administrator can switch off. */
export const PluginUiSurfaceKindSchema = t.Union(
	[t.Literal("page"), t.Literal("dialog"), t.Literal("tab"), t.Literal("slot"), t.Literal("searchProvider"), t.Literal("playbackPreRoll")],
	{ $id: "PluginUiSurfaceKind" },
);

export type PluginUiSurfaceKind = typeof PluginUiSurfaceKindSchema.static;

/** One switchable piece of a plugin's UI. `key` is stable across restarts and is what overrides refer to. */
export const PluginUiContributionSchema = t.Object(
	{
		key: t.String(),
		surface: PluginUiSurfaceKindSchema,
		label: t.String(),
		adminOnly: t.Boolean(),
		enabled: t.Boolean(),
	},
	{ $id: "PluginUiContribution" },
);

export type PluginUiContribution = typeof PluginUiContributionSchema.static;

/** Interface switches of one plugin. `enabled: false` hides the plugin's whole UI regardless of the contributions. */
export const PluginUiSettingsSchema = t.Object(
	{
		pluginId: t.String(),
		enabled: t.Boolean(),
		contributions: t.Array(PluginUiContributionSchema),
	},
	{ $id: "PluginUiSettings" },
);

export type PluginUiSettings = typeof PluginUiSettingsSchema.static;

export const UpdatePluginUiSettingsBodySchema = t.Object(
	{
		enabled: t.Boolean(),
		/** Keys of the contributions to hide; every other contribution stays visible. */
		disabledKeys: t.Array(t.String({ minLength: 1 }), { maxItems: 500 }),
	},
	{ $id: "UpdatePluginUiSettingsBody" },
);

export type UpdatePluginUiSettingsBody = typeof UpdatePluginUiSettingsBodySchema.static;
