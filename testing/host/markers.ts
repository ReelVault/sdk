import type { ErrorCode } from "../../common/errors";
import { type CreateMediaMarker, type MediaMarker, validatePluginMarkers } from "../../common/media-markers";
import { fail } from "../errors";
import { TEST_PLUGIN_ID } from "../helpers";

export function listMarkers(storedMarkers: Map<string, MediaMarker[]>, mediaFileId: string): MediaMarker[] {
	return (storedMarkers.get(mediaFileId) ?? [])
		.filter((marker) => marker.pluginId === TEST_PLUGIN_ID)
		.toSorted((left, right) => left.startSeconds - right.startSeconds)
		.map((marker) => structuredClone(marker));
}

export function setMarkers(
	storedMarkers: Map<string, MediaMarker[]>,
	assertKnownMediaFile: (mediaFileId: string, code?: ErrorCode) => void,
	onMarkersUpdated: (mediaFileId: string, markerCount: number) => void,
	mediaFileId: string,
	markers: readonly CreateMediaMarker[],
): MediaMarker[] {
	const validation = validatePluginMarkers(TEST_PLUGIN_ID, markers);
	if (!validation.ok) {
		if (validation.reason === "not-array") {
			fail("validation", "plugin.marker_invalid", `Plugin '${TEST_PLUGIN_ID}' markers must be an array`, { plugin: TEST_PLUGIN_ID });
		}
		// Like the server, string/number types are carried in params; objects are never dumped
		// (boolean/null/undefined types have no representable value in the test-host params type).
		const { type } = validation;
		const params = typeof type === "string" || typeof type === "number" ? { plugin: TEST_PLUGIN_ID, type } : { plugin: TEST_PLUGIN_ID };
		fail("validation", "plugin.marker_invalid", `Plugin '${TEST_PLUGIN_ID}' marker is invalid`, params);
	}

	assertKnownMediaFile(mediaFileId);
	const now = new Date().toISOString();
	const saved: MediaMarker[] = validation.markers
		.map((marker) => ({
			id: crypto.randomUUID(),
			mediaFileId,
			type: marker.type,
			startSeconds: marker.startSeconds,
			endSeconds: marker.endSeconds,
			label: marker.label ?? null,
			source: marker.source,
			pluginId: marker.pluginId,
			createdAt: now,
			updatedAt: now,
		}))
		.toSorted((left, right) => left.startSeconds - right.startSeconds);
	const others = (storedMarkers.get(mediaFileId) ?? []).filter((marker) => marker.pluginId !== TEST_PLUGIN_ID);
	storedMarkers.set(mediaFileId, [...others, ...saved]);
	onMarkersUpdated(mediaFileId, saved.length);

	return structuredClone(saved);
}

export function clearMarkers(
	storedMarkers: Map<string, MediaMarker[]>,
	onMarkersUpdated: (mediaFileId: string, markerCount: number) => void,
	mediaFileId: string,
): void {
	// Like the server, clearing an unknown media file is a scoped no-op that
	// still publishes the update event; it never refuses on file existence.
	const others = (storedMarkers.get(mediaFileId) ?? []).filter((marker) => marker.pluginId !== TEST_PLUGIN_ID);
	storedMarkers.set(mediaFileId, others);
	onMarkersUpdated(mediaFileId, 0);
}
