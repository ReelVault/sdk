import type { PluginUiSchemaSurface } from "./ui-node.types";
import type {
	PluginDecorationAnchor,
	PluginDecorationPlacement,
	PluginDialogSize,
	PluginLocalizedText,
	PluginSlotName,
	PluginTabHostName,
} from "./vocabulary";

export type { PluginDialogSize, PluginLocalizedText, PluginSlotName, PluginTabHostName } from "./vocabulary";

/**
 * UI manifest grammar shared by the server validator and the author checker:
 * contribution ids, the single-segment page path mounted under
 * `/plugins/<id>/page/`, and custom-element tag names.
 */
export const PLUGIN_UI_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const PLUGIN_UI_PAGE_PATH_PATTERN = /^[A-Za-z0-9._-]+$/;
export const PLUGIN_UI_CUSTOM_ELEMENT_PATTERN = /^[a-z][a-z0-9._]*-[a-z0-9._-]*$/;

/**
 * Plugin UI Manifest (`ui.json`)
 *
 * Declares where a plugin contributes UI. A surface renders either as a
 * **declarative schema** (host-rendered, no JavaScript) or as a **custom
 * element** (a Web Component defined by the manifest `entry` module). Custom
 * elements mount inline in the host document — no iframes, no sandbox, no
 * postMessage — styled in isolation by Shadow DOM while CSS custom properties
 * (theme tokens, fonts) inherit from the host.
 */

/**
 * A custom-element surface. The host imports the module that defines `tag`
 * (see `PluginUiManifest.entry`) and mounts it.
 */
export interface PluginSurface {
	/** Custom element tag name, e.g. `rv-bug-reports-panel`. */
	tag: string;
}

/** A click action a slot contribution can perform. */
export type PluginSlotAction =
	/** Navigate to one of the plugin's own pages. */
	| { type: "page"; page: string; params?: Record<string, string> | undefined }
	/** Open one of the plugin's own dialogs. */
	| { type: "dialog"; dialog: string; params?: Record<string, string> | undefined }
	/** Navigate to an application route. */
	| { type: "navigate"; href: string }
	/** Open an external URL in a new tab. */
	| { type: "external"; href: string };

/**
 * A contribution to a named slot. Exactly one surface source is present:
 * `action` (clickable button/menu item), `element` (inline custom element),
 * `schema` (inline declarative schema) or `schemaRef` (schema JSON file).
 */
export interface PluginSlotContribution {
	/**
	 * Stable id of the entry within its slot. Administrator interface switches
	 * are keyed by it, so they survive reordering. Without one the key is derived
	 * from the entry's action or element.
	 */
	id?: string | undefined;
	label: PluginLocalizedText;
	/** Lucide icon name from the host allowlist. */
	icon?: string | undefined;
	/** Click behaviour when the contribution is a button/menu item. */
	action?: PluginSlotAction | undefined;
	/** Inline custom element when the contribution is an embedded widget. */
	element?: PluginSurface | undefined;
	/** Declarative schema rendered with the host's components (inlined by the server). */
	schema?: PluginUiSchemaSurface | undefined;
	/** Path (relative to the plugin dir) to a JSON schema inlined by the server. */
	schemaRef?: string | undefined;
	/** Position priority (lower = first). Default: 100. */
	priority?: number | undefined;
	/** Render only for administrators. */
	adminOnly?: boolean | undefined;
	/** Render the label as an icon-only control (accessible name kept). */
	iconOnly?: boolean | undefined;
}

/**
 * How a surface renders: a custom element (`tag`) or a declarative schema
 * (`schema` inline / `schemaRef` to a JSON file). Exactly one is required.
 */
export interface PluginSurfaceDefinition {
	/** Custom element tag rendered for this surface. */
	tag?: string | undefined;
	/** Declarative schema rendered with the host's components. */
	schema?: PluginUiSchemaSurface | undefined;
	/** Path (relative to the plugin dir) to a JSON schema produced by the build. */
	schemaRef?: string | undefined;
}

/** A full-page surface owned by the plugin. */
export interface PluginPageContribution extends PluginSurfaceDefinition {
	/** Stable identifier used by slots/tabs to reference this page. */
	id: string;
	/** URL path segment, mounted at `/plugins/<pluginId>/page/<path>`. */
	path: string;
	name: PluginLocalizedText;
	icon?: string | undefined;
	/** Visible and reachable only to administrators. */
	adminOnly?: boolean | undefined;
	/** Where the host advertises this page. `false` hides it from navigation. */
	nav?: "user" | "admin" | false | undefined;
	/** Navigation order (lower = first). Default: 100. */
	priority?: number | undefined;
}

/** A modal surface owned by the plugin. */
export interface PluginDialogContribution extends PluginSurfaceDefinition {
	/** Stable identifier used by slot actions to open this dialog. */
	id: string;
	title: PluginLocalizedText;
	icon?: string | undefined;
	size?: PluginDialogSize | undefined;
	adminOnly?: boolean | undefined;
}

/** A tab injected into an existing host surface. */
export interface PluginTabContribution {
	/** Stable identifier within the host. */
	id: string;
	/** Host surface that receives the tab. */
	host: PluginTabHostName;
	label: PluginLocalizedText;
	icon?: string | undefined;
	/** Id of a page in this manifest whose content fills the tab. */
	page: string;
	adminOnly?: boolean | undefined;
	/** Tab order (lower = first). Default: 100. */
	priority?: number | undefined;
}

/** A static image the host draws on an anchor. */
export interface PluginImageDecoration {
	/**
	 * Name of a boolean field of the plugin configuration; the server offers the decoration only while it is on.
	 * Must match the plugin UI id pattern: start with a letter or digit, then letters, digits, `.`, `_` or `-`.
	 */
	setting?: string | undefined;
	kind: "image";
	/** Anchor that receives the image; `page` is the whole viewport. */
	anchor: PluginDecorationAnchor;
	/**
	 * Image file relative to the plugin directory, e.g. `./assets/christmas/hat.svg`. Must start with `./`
	 * (subdirectories allowed) and end in `.svg`, `.png` or `.webp`.
	 */
	asset: string;
	placement: PluginDecorationPlacement;
	/** Size in CSS pixels, 1–2000. With `repeat` the width is one tile and the image spans the whole anchor. */
	width: number;
	/** Size in CSS pixels, 1–2000. */
	height: number;
	/** Shift from the placement in CSS pixels, −2000 to 2000; positive moves towards the end and down. */
	offsetX?: number | undefined;
	/** Shift from the placement in CSS pixels, −2000 to 2000; positive moves towards the end and down. */
	offsetY?: number | undefined;
	/** Tile the image horizontally across the anchor. */
	repeat?: boolean | undefined;
}

/**
 * Images falling over the whole page. A motion effect: the host hides it from viewers who prefer
 * reduced motion.
 */
export interface PluginParticlesDecoration {
	/**
	 * Name of a boolean field of the plugin configuration; the server offers the decoration only while it is on.
	 * Must match the plugin UI id pattern: start with a letter or digit, then letters, digits, `.`, `_` or `-`.
	 */
	setting?: string | undefined;
	kind: "particles";
	anchor: "page";
	/**
	 * Image file relative to the plugin directory, e.g. `./assets/snow.svg`. Must start with `./`
	 * (subdirectories allowed) and end in `.svg`, `.png` or `.webp`.
	 */
	asset: string;
	/** Particles on screen at once, 1–80. */
	count: number;
	/** Largest particle edge in CSS pixels, 1–64. */
	size: number;
}

export type PluginDecoration = PluginImageDecoration | PluginParticlesDecoration;

/** A holiday look that the server offers every year between two dates. */
export interface PluginSeasonalEvent {
	/**
	 * Stable identifier; the administrator switch is keyed by it. Must match the plugin UI id pattern
	 * (start with a letter or digit, then letters, digits, `.`, `_` or `-`) and be unique among events.
	 */
	id: string;
	/** Display name; a non-empty string or a non-empty map of locale to non-empty string. */
	name: PluginLocalizedText;
	/**
	 * First day as `MM-DD` in server time (month 01–12, day 01–31), included. `from` after `to` wraps over
	 * New Year.
	 */
	from: string;
	/** Last day as `MM-DD` in server time (month 01–12, day 01–31), included. */
	to: string;
	/** At most 32 decorations for one event. */
	decorations: PluginDecoration[];
}

export interface PluginUiManifest {
	/**
	 * Seasonal events. `GET /v1/plugins/ui/manifest` carries only the ones running today.
	 */
	seasonalEvents?: PluginSeasonalEvent[] | undefined;
	/**
	 * JSON files relative to the plugin directory, one `PluginSeasonalEvent` each. The server inlines them
	 * into `seasonalEvents`, so clients never see this field.
	 */
	seasonalEventFiles?: string[] | undefined;
	/**
	 * Name of a string field of the plugin configuration that overrides which seasonal event runs: `auto` follows
	 * each event's date range, `none` hides every event, and any other value is the id of the event offered every
	 * day. Useful for previewing a look outside its dates. Must match the plugin UI id pattern.
	 */
	seasonalEventOverrideField?: string | undefined;
	/** Plugin display name. */
	name: string;
	/** Plugin version. */
	version: string;
	/**
	 * Locale the plugin falls back to when a localized text has no entry for the
	 * host locale (e.g. `"en"`). Defaults to the first entry of each map.
	 */
	defaultLocale?: string | undefined;
	/**
	 * ESM module (relative to the plugin directory) that registers every custom
	 * element the plugin declares, e.g. `./dist/ui/index.js`. Required only when
	 * a surface uses `tag`; schema-only plugins omit it.
	 */
	entry?: string | undefined;
	/** Full-page surfaces. */
	pages?: PluginPageContribution[] | undefined;
	/** Modal surfaces. */
	dialogs?: PluginDialogContribution[] | undefined;
	/** Tabs injected into named hosts. */
	tabs?: Partial<Record<PluginTabHostName, PluginTabContribution[]>> | undefined;
	/** Inline slot contributions. */
	slots?: Partial<Record<PluginSlotName, PluginSlotContribution[]>> | undefined;
	/**
	 * Declares that this plugin supplies pre-play content for the player (e.g.
	 * cinema-mode trailers). `endpoint` is a plugin route (relative, mounted
	 * under `/v1/ext/<pluginId>/`) returning the pre-roll entries; the host
	 * consults the first such plugin before starting playback.
	 */
	playbackPreRoll?: { endpoint: string } | undefined;
	/**
	 * Declares that this plugin extends the host's global search with provider
	 * titles. `endpoint` is queried with `?query=<term>` and returns search
	 * items; `requestEndpoint` (optional) accepts a POST with the same item to
	 * create a request for it; `itemPage` (optional) is the manifest page id
	 * opened when an item is selected (receives providerId/externalId/mediaType
	 * as query params).
	 */
	searchProvider?: { endpoint: string; requestEndpoint?: string | undefined; itemPage?: string | undefined } | undefined;
}

/** Aggregated UI manifest returned by GET /v1/plugins/ui/manifest. */
export interface PluginUiManifestResponse {
	/** Per-plugin UI manifests, keyed by plugin ID. */
	plugins: Record<string, PluginUiManifest>;
}
