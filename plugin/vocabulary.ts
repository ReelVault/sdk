import { PLUGIN_CAPABILITIES } from "../common/plugin-runtime-limits";

export type { PluginCapabilityName } from "../common/plugin-runtime-limits";
export { PLUGIN_CAPABILITIES } from "../common/plugin-runtime-limits";

export const PLUGIN_CAPABILITY_SET: ReadonlySet<string> = new Set(PLUGIN_CAPABILITIES);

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
