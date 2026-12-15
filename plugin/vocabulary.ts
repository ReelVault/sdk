import { PLUGIN_CAPABILITIES } from "../common/plugin-runtime-limits";

export type { PluginCapabilityName } from "../common/plugin-runtime-limits";
export { PLUGIN_CAPABILITIES } from "../common/plugin-runtime-limits";

export const PLUGIN_CAPABILITY_SET: ReadonlySet<string> = new Set(PLUGIN_CAPABILITIES);

/**
 * Versioning metadata for one plugin-vocabulary value. `since` is the SDK
 * version that introduced `value`; `deprecated` and `removedIn` are set only
 * when the value is deprecated or scheduled for removal, so consumers can
 * warn or refuse before the removing release instead of discovering the
 * break at upgrade time.
 */
export interface PluginVersionRecord<TValue> {
	readonly value: TValue;
	/** SDK version that introduced `value`. */
	readonly since: string;
	/** SDK version that deprecated `value`, when deprecated. */
	readonly deprecated?: string | undefined;
	/** SDK version scheduled to remove `value`, when a removal is scheduled. */
	readonly removedIn?: string | undefined;
}

/**
 * Manifest contract versions in introduction order. This record list is the
 * single source for the manifest `apiVersion` type, the generated plugin
 * contract and the grant-view schema: add a version here only.
 */
export const PLUGIN_MANIFEST_API_VERSION_RECORDS = [
	{ value: 1, since: "1.0.0" },
	{ value: 2, since: "1.4.0" },
] as const satisfies ReadonlyArray<PluginVersionRecord<number>>;

export type PluginManifestApiVersion = (typeof PLUGIN_MANIFEST_API_VERSION_RECORDS)[number]["value"];

/** Every manifest contract version, derived from {@link PLUGIN_MANIFEST_API_VERSION_RECORDS}. */
export const PLUGIN_MANIFEST_API_VERSIONS: readonly PluginManifestApiVersion[] = PLUGIN_MANIFEST_API_VERSION_RECORDS.map(
	(record) => record.value,
);

/**
 * Provider contribution kinds in declaration order, with the versioning
 * metadata for each kind. `"search"` and `"discovery"` are deprecated: the
 * server records them as consent metadata only and does not reconcile them
 * against runtime registrations, unlike the other kinds.
 */
export const PLUGIN_PROVIDER_KIND_RECORDS = [
	{ value: "metadata", since: "1.4.0" },
	{ value: "subtitle", since: "1.4.0" },
	{ value: "analyzer", since: "1.4.0" },
	{ value: "search", since: "1.4.0", deprecated: "1.7.0", removedIn: "2.0.0" },
	{ value: "discovery", since: "1.4.0", deprecated: "1.7.0", removedIn: "2.0.0" },
	{ value: "auth", since: "1.4.0" },
	{ value: "notification", since: "1.4.0" },
] as const satisfies ReadonlyArray<PluginVersionRecord<string>>;

export type PluginProviderKind = (typeof PLUGIN_PROVIDER_KIND_RECORDS)[number]["value"];

/**
 * Provider kinds deprecated since 1.7.0 and scheduled for removal in 2.0.0:
 * `"search"` and `"discovery"`. They remain in {@link PluginProviderKind} so
 * existing manifests keep validating until the removing release.
 *
 * @deprecated Use one of the non-deprecated kinds in {@link PLUGIN_PROVIDER_KIND_RECORDS}.
 */
export type DeprecatedPluginProviderKind = (typeof PLUGIN_PROVIDER_KIND_RECORDS)[number] extends infer RecordType extends
	PluginVersionRecord<PluginProviderKind>
	? RecordType extends { readonly deprecated: string }
		? RecordType["value"]
		: never
	: never;

/** Every provider contribution kind, derived from {@link PLUGIN_PROVIDER_KIND_RECORDS}. */
export const PLUGIN_PROVIDER_KINDS: readonly PluginProviderKind[] = PLUGIN_PROVIDER_KIND_RECORDS.map((record) => record.value);

/**
 * Named slot extension points rendered inline by the host. Each name maps to a
 * fixed mount location in the application UI.
 */
export const PLUGIN_SLOT_NAMES = [
	"root-floating-overlay",
	"player-overlay",
	"player-controls",
	"player-footer",
	"dashboard-section",
	"details-action-bar",
	"details-dropdown",
	"media-file-card-actions",
	"admin-sidebar-plugin-section",
	"navbar-profile-menu",
] as const;

export type PluginSlotName = (typeof PLUGIN_SLOT_NAMES)[number];

/**
 * Places of the web UI a seasonal event may decorate. The host marks each one in its own markup; a plugin
 * only names them and never queries the DOM.
 */
export const PLUGIN_DECORATION_ANCHORS = ["page", "navbar", "logo", "hero", "section-heading", "card"] as const;

export type PluginDecorationAnchor = (typeof PLUGIN_DECORATION_ANCHORS)[number];

/** Where an image sits on its anchor. `start`/`end` follow the writing direction. */
export const PLUGIN_DECORATION_PLACEMENTS = ["top", "bottom", "top-start", "top-end", "bottom-start", "bottom-end"] as const;

export type PluginDecorationPlacement = (typeof PLUGIN_DECORATION_PLACEMENTS)[number];

/** Named tab hosts a plugin can contribute tabs into. */
export const PLUGIN_TAB_HOST_NAMES = ["details", "admin-plugin", "settings"] as const;

export type PluginTabHostName = (typeof PLUGIN_TAB_HOST_NAMES)[number];

/**
 * Content-Security-Policy directives a plugin may extend in the host web UI.
 * Content directives only — a plugin can never widen script or style execution.
 */
export const PLUGIN_CSP_DIRECTIVES = ["img-src", "media-src", "connect-src", "font-src", "frame-src"] as const;

export type PluginCspDirective = (typeof PLUGIN_CSP_DIRECTIVES)[number];

export const PLUGIN_CSP_DIRECTIVE_SET: ReadonlySet<string> = new Set(PLUGIN_CSP_DIRECTIVES);

/**
 * Directive → origin sources the host appends to its web UI policy. Each array
 * must be non-empty and hold at most 50 sources in total across directives.
 * Every source is a bare `http://`/`https://` origin (for example
 * `"https://cdn.example.com"`), optionally with a `*.` subdomain wildcard and
 * a port, never a path.
 */
export type PluginCspDirectives = Partial<Record<PluginCspDirective, string[]>>;

export const PLUGIN_DIALOG_SIZES = ["sm", "md", "lg", "xl"] as const;

export type PluginDialogSize = (typeof PLUGIN_DIALOG_SIZES)[number];

/** Declarative schema vocabulary (validated by the host before rendering). */
export const PLUGIN_SCHEMA_NODE_TYPES = [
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
] as const;

export type PluginSchemaNodeType = (typeof PLUGIN_SCHEMA_NODE_TYPES)[number];

export const PLUGIN_SCHEMA_FIELD_INPUTS = ["text", "textarea", "number", "select", "switch", "checkbox", "secret", "date"] as const;

export type PluginSchemaFieldInput = (typeof PLUGIN_SCHEMA_FIELD_INPUTS)[number];

export const PLUGIN_SCHEMA_CONDITION_OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "contains", "truthy", "falsy"] as const;

export type PluginSchemaConditionOp = (typeof PLUGIN_SCHEMA_CONDITION_OPS)[number];

export const PLUGIN_SCHEMA_ACTION_TYPES = ["submit", "call", "delete", "navigate", "openDialog", "close", "toast", "refresh"] as const;

export type PluginSchemaActionType = (typeof PLUGIN_SCHEMA_ACTION_TYPES)[number];

/**
 * A label that may be localized. A plain string is used verbatim; a record is
 * resolved against the active locale, falling back to the first entry.
 */
export type { PluginLocalizedText } from "../common/plugins";
