import { safeUuid } from "../common/uuid";
import type { PluginLoginMethod } from "./hooks";

export interface PluginEventEnvelope {
	eventId: string;
	payloadVersion: 1;
	occurredAt: string;
	correlationId: string;
}

/** Identifiers shared by the pause, resume and completion lifecycle signals. */
interface PlaybackTransitionData {
	sessionId: string;
	mediaFileId: string;
	profileId?: string | undefined;
	userId?: string | undefined;
	position?: number | undefined;
	/** Set when the server (buffering, idle timeout, autoplay) rather than the user caused the transition. */
	isAutomated?: boolean | undefined;
}

export interface PluginEventDataMap {
	"plugin.enabled": { pluginId: string };
	"plugin.disabled": { pluginId: string };
	"library.scan.started": { libraryId: string; scanId: string };
	"library.scan.completed": { libraryId: string; scanId: string; errors: number };
	"media.file.discovered": { libraryId: string; mediaFileId: string };
	"media.file.ready": { libraryId: string; mediaFileId: string; metadataId: string };
	"media.file.unavailable": { libraryId: string; mediaFileId: string };
	"metadata.search.requested": { type: "movie" | "tv_show"; title: string; year?: number | undefined };
	"metadata.saved": { metadataId: string };
	"metadata.refreshed": { metadataId: string };
	"artifact.created": { mediaFileId: string; artifactId: string; artifactType: string };
	"notification.created": {
		notificationId: string;
		userId: string;
		profileId?: string | undefined;
		type: string;
		title: string;
		message?: string | null | undefined;
		link?: string | null | undefined;
		data?: Record<string, unknown> | undefined;
		sourcePluginId?: string | null | undefined;
	};
	"playback.session.started": { sessionId: string; mediaFileId: string };
	"playback.session.ended": { sessionId: string; mediaFileId: string; reason?: string | undefined };
	"playback.lifecycle.started": {
		sessionId: string;
		userId?: string | undefined;
		profileId: string;
		mediaFileId: string;
		mode: "direct-stream" | "transcode";
		videoCodec: string | null;
		audioCodec: string | null;
		videoBitrateKbps: number | null;
		audioStreamIndex: number | null;
		startedAt: string;
	};
	"playback.lifecycle.progress": {
		profileId: string;
		mediaFileId: string;
		position: number;
		duration: number;
		progressPercent: number;
		audioStreamIndex?: number | null | undefined;
		subtitleId?: string | null | undefined;
		updatedAt: string;
	};
	"playback.lifecycle.stopped": {
		sessionId: string;
		mediaFileId: string;
		reason: string;
		stoppedAt: string;
	};
	"playback.progress.updated": {
		profileId: string;
		mediaFileId: string;
		position: number;
		duration: number;
		completed: boolean;
		audioStreamIndex?: number | null | undefined;
		subtitleId?: string | null | undefined;
	};
	"playback.paused": PlaybackTransitionData;
	"playback.resumed": PlaybackTransitionData;
	/** `metadataId` is the title that was completed; it is optional so older publishers stay valid. */
	"playback.completed": PlaybackTransitionData & { metadataId?: string | undefined };
	"media.file.identified": { mediaFileId: string; metadataId: string; status: "matched" | "unmatched" | "ignored" };
	"media.file.technical-data-updated": { mediaFileId: string; size: number; sourceMtimeMs: number; audioChanged: boolean };
	"media.markers.updated": { mediaFileId: string; markerCount: number };
	"user.registered": { userId: string };
	"user.logged-in": { userId: string; method: PluginLoginMethod };
	"user.logged-out": { userId: string };
	"user.password-changed": { userId: string };
	"user.two-factor-changed": { userId: string; enabled: boolean };
	"user.created": { userId: string };
	"user.updated": { userId: string };
	"user.deleted": { userId: string };
	"user.banned": { userId: string; banned: boolean };
	"profile.created": { profileId: string; userId: string };
	"profile.deleted": { profileId: string; userId: string };
	"profile.switched": { profileId: string; userId: string };
	"playback.seeked": { sessionId: string; position: number };
	"download.completed": { downloadId: string; profileId: string; mediaFileId: string };
	"download.failed": { downloadId: string; profileId: string; mediaFileId: string; reason: string };
	"playlist.changed": { profileId: string; playlistId: string; metadataIds: string[]; action: "added" | "removed" | "cleared" };
	"rating.changed": { profileId: string; metadataId: string; rating: number | null };
	"library.created": { libraryId: string };
	"library.deleted": { libraryId: string };
	"settings.updated": { keys: string[] };
	"media.file.reassigned": { mediaFileId: string; fromMetadataId: string | null; toMetadataId: string };
	"media.file.deleted": { mediaFileId: string };
}

export type PluginEventName = keyof PluginEventDataMap;

/**
 * Every event name the host can emit, in `PluginEventDataMap` declaration order.
 * The probes below fail compilation if an event is added to one side only.
 */
export const PLUGIN_EVENT_NAMES = [
	"plugin.enabled",
	"plugin.disabled",
	"library.scan.started",
	"library.scan.completed",
	"media.file.discovered",
	"media.file.ready",
	"media.file.unavailable",
	"metadata.search.requested",
	"metadata.saved",
	"metadata.refreshed",
	"artifact.created",
	"notification.created",
	"playback.session.started",
	"playback.session.ended",
	"playback.lifecycle.started",
	"playback.lifecycle.progress",
	"playback.lifecycle.stopped",
	"playback.progress.updated",
	"playback.paused",
	"playback.resumed",
	"playback.completed",
	"media.file.identified",
	"media.file.technical-data-updated",
	"media.markers.updated",
	"user.registered",
	"user.logged-in",
	"user.logged-out",
	"user.password-changed",
	"user.two-factor-changed",
	"user.created",
	"user.updated",
	"user.deleted",
	"user.banned",
	"profile.created",
	"profile.deleted",
	"profile.switched",
	"playback.seeked",
	"download.completed",
	"download.failed",
	"playlist.changed",
	"rating.changed",
	"library.created",
	"library.deleted",
	"settings.updated",
	"media.file.reassigned",
	"media.file.deleted",
] as const satisfies readonly PluginEventName[];

type MissingPluginEventNames = Exclude<PluginEventName, (typeof PLUGIN_EVENT_NAMES)[number]>;
type ExtraPluginEventNames = Exclude<(typeof PLUGIN_EVENT_NAMES)[number], PluginEventName>;
type PluginEventNamesAreExact = [MissingPluginEventNames, ExtraPluginEventNames] extends [never, never] ? true : false;

const _pluginEventNamesAreExact: PluginEventNamesAreExact = true;

export type PluginEventPayload<TEvent extends PluginEventName> = PluginEventEnvelope & PluginEventDataMap[TEvent];

export type PluginEventMap = { [TEvent in PluginEventName]: PluginEventPayload<TEvent> };

export type PluginEventInput<TEvent extends PluginEventName> = PluginEventDataMap[TEvent] & { correlationId?: string | undefined };

export type PluginEventHandler<TEvent extends PluginEventName> = (payload: Readonly<PluginEventPayload<TEvent>>) => void | Promise<void>;

export interface PluginEvents {
	on<TEvent extends PluginEventName>(event: TEvent, handler: PluginEventHandler<TEvent>): void;
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
	if (value === null || typeof value !== "object" || seen.has(value)) return value;
	seen.add(value);
	Object.freeze(value);
	for (const child of Object.values(value)) deepFreeze(child, seen);

	return value;
}

/**
 * Builds the frozen payload every handler of an event shares. The input is
 * cloned first, so neither the caller's object nor a later handler's view is
 * affected by freezes or mutations here.
 *
 * The clone is `structuredClone`, so the payload must be cloneable data
 * (JSON-like values, `Date`, cyclic graphs — the clone preserves cycles and
 * shared references between fields). A function or symbol anywhere in `data`
 * refuses with structuredClone's `DataCloneError` instead of being dropped.
 * `Date` values are cloned like everything else, but freezing a `Date` does
 * not freeze its internal time slot: `setTime()` on the payload's `Date`
 * still mutates the one copy every handler sees (never the caller's original).
 */
export function createPluginEventPayload<TEvent extends PluginEventName>(
	payload: PluginEventInput<TEvent>,
	now = new Date(),
): PluginEventPayload<TEvent> {
	const envelope: PluginEventEnvelope = {
		eventId: safeUuid(),
		payloadVersion: 1,
		occurredAt: now.toISOString(),
		correlationId: payload.correlationId ?? safeUuid(),
	};
	// Handlers share the payload, so clone the caller's data first: a handler
	// cannot mutate what another handler sees, and the caller's own object
	// (and everything nested in it) is never frozen as a side effect.
	const combined = { ...structuredClone(payload), ...envelope };

	return deepFreeze(combined);
}
