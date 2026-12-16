/**
 * Host contract shared with plugin custom elements.
 *
 * Plugin UI runs inside the host document (same origin) as a Web Component, so
 * there is no postMessage bridge: the host assigns a live `PluginUiHost` object
 * to the element's `reelvaultHost` property and the element talks to the host
 * directly.
 */

import type { PluginVersionRecord } from "../common/plugin-runtime-limits";
import type { RealtimeEventName, RealtimePayload } from "../common/realtime";
import type { PluginHttpMethod } from "./http";

/** Versioning metadata for {@link PLUGIN_UI_PROTOCOL_VERSION}. */
export const PLUGIN_UI_PROTOCOL_VERSION_RECORD = { value: 2, since: "1.0.0" } as const satisfies PluginVersionRecord<2>;

/** Version of the host context/host API contract handed to plugin elements. */
export const PLUGIN_UI_PROTOCOL_VERSION = PLUGIN_UI_PROTOCOL_VERSION_RECORD.value;

export type PluginUiProtocolVersion = typeof PLUGIN_UI_PROTOCOL_VERSION;

export interface PluginUiUserContext {
	id: string;
	role: string;
	name?: string | undefined;
}

export interface PluginUiProfileContext {
	id: string;
	name: string;
}

/** A browser-reported buffered range, in absolute playback time. */
export interface PluginUiBufferedRange {
	startTime: number;
	endTime: number;
}

export interface PluginUiPlayerContext {
	currentTime?: number | undefined;
	duration?: number | undefined;
	mediaFileId?: string | undefined;
	/** Playback session the mounted player is streaming. */
	sessionId?: string | undefined;
	/** True while playback is paused (including before the first play). */
	paused?: boolean | undefined;
	/** Playback rate multiplier (1 = normal speed). */
	rate?: number | undefined;
	/** Player volume, on the host's own scale (may exceed 1 with audio boost). */
	volume?: number | undefined;
	/** Ranges the player has buffered. */
	buffered?: PluginUiBufferedRange[] | undefined;
}

/** Ambient device/browser info the host shares with plugin surfaces. */
export interface PluginUiDeviceContext {
	userAgent?: string | undefined;
	language?: string | undefined;
	screenResolution?: string | undefined;
	browser?: string | undefined;
	os?: string | undefined;
}

/** Ambient data the host shares with a mounted plugin surface. */
export interface PluginUiContext {
	protocolVersion: number;
	pluginId: string;
	/** Page id when the surface is a page or tab. */
	page?: string | undefined;
	/** Dialog id when the surface is a dialog. */
	dialog?: string | undefined;
	/** Route params supplied by the triggering contribution. */
	params: Record<string, string>;
	locale: string;
	theme: "light" | "dark";
	apiBaseUrl: string;
	/** Full current page URL (for context capture, e.g. bug reports). */
	pageUrl?: string | undefined;
	user?: PluginUiUserContext | undefined;
	profile?: PluginUiProfileContext | undefined;
	player?: PluginUiPlayerContext | undefined;
	device?: PluginUiDeviceContext | undefined;
}

export type PluginUiToastLevel = "success" | "error" | "info";

export interface PluginUiApiCallOptions {
	method?: PluginHttpMethod | undefined;
	query?: Record<string, string> | undefined;
	body?: unknown;
}

export interface PluginUiApi {
	/** Calls one of the plugin's own backend routes (`/v1/ext/<id>/<path>`). */
	call<TResult = unknown>(path: string, options?: PluginUiApiCallOptions): Promise<TResult>;
}

/** Everything a plugin element can do through the host. */
export interface PluginUiHost {
	readonly protocolVersion: number;
	readonly pluginId: string;
	/** Current ambient context (updated live; subscribe via `onContext`). */
	readonly context: PluginUiContext;
	readonly api: PluginUiApi;
	/** Navigate the host application to an in-app path. */
	navigate(to: string): void;
	/** Open one of the plugin's dialogs, optionally with extra params. */
	openDialog(dialog: string, params?: Record<string, string>): void;
	/** Close the host surface containing this element (dialogs). */
	close(): void;
	toast(level: PluginUiToastLevel, message: string): void;
	/** Live playback state (empty object when no player is mounted). */
	getPlayerState(): PluginUiPlayerContext;
	/** Start/resume playback on the mounted player (no-op when none is mounted). */
	play(): void;
	/** Pause the mounted player (no-op when none is mounted). */
	pause(): void;
	/** Seek the host player to an absolute position in seconds. */
	seek(time: number): void;
	/** Set the mounted player's playback rate multiplier. */
	setRate(rate: number): void;
	/** Set the mounted player's volume (on the host's own scale). */
	setVolume(volume: number): void;
	/** Called immediately with the current state, then on every live change. */
	onPlayerState(listener: (state: PluginUiPlayerContext) => void): () => void;
	onContext(listener: (context: PluginUiContext) => void): () => void;
	/**
	 * Subscribe to a host realtime event; returns an unsubscribe function. The
	 * event name is the closed realtime vocabulary, so a typo fails compilation
	 * instead of silently never firing, and the payload is typed per event
	 * (`plugin:*` events carry `unknown`, as their shape is plugin-defined).
	 */
	onEvent<E extends RealtimeEventName>(event: E, listener: (payload: RealtimePayload<E>) => void): () => void;
}
