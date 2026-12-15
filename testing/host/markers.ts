import type { ErrorCode } from "../../common/errors";
import type { CreateMediaMarker, MediaMarker } from "../../common/media-markers";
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
	assertKnownMediaFile(mediaFileId);
	const now = new Date().toISOString();
	const saved: MediaMarker[] = markers
		.map((marker) => {
			if (marker.startSeconds < 0 || marker.endSeconds < marker.startSeconds) {
				fail("validation", "plugin.marker_invalid", "A marker needs 0 <= startSeconds <= endSeconds");
			}

			return {
				id: crypto.randomUUID(),
				mediaFileId,
				type: marker.type,
				startSeconds: marker.startSeconds,
				endSeconds: marker.endSeconds,
				label: marker.label ?? null,
				source: marker.source ?? "plugin",
				pluginId: marker.pluginId ?? TEST_PLUGIN_ID,
				createdAt: now,
				updatedAt: now,
			};
		})
		.toSorted((left, right) => left.startSeconds - right.startSeconds);
	const others = (storedMarkers.get(mediaFileId) ?? []).filter((marker) => marker.pluginId !== TEST_PLUGIN_ID);
	storedMarkers.set(mediaFileId, [...others, ...saved]);
	onMarkersUpdated(mediaFileId, saved.length);

	return structuredClone(saved);
}

export function clearMarkers(
	storedMarkers: Map<string, MediaMarker[]>,
	assertKnownMediaFile: (mediaFileId: string, code?: ErrorCode) => void,
	onMarkersUpdated: (mediaFileId: string, markerCount: number) => void,
	mediaFileId: string,
): void {
	assertKnownMediaFile(mediaFileId);
	const others = (storedMarkers.get(mediaFileId) ?? []).filter((marker) => marker.pluginId !== TEST_PLUGIN_ID);
	storedMarkers.set(mediaFileId, others);
	onMarkersUpdated(mediaFileId, 0);
}
