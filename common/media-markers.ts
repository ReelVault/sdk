import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";
import { isRecord } from "./type.utils";

export const mediaMarkerTypes = ["intro", "credits", "recap", "chapter", "highlight"] as const;

export type MediaMarkerType = (typeof mediaMarkerTypes)[number];

const MEDIA_MARKER_TYPE_SET: ReadonlySet<unknown> = new Set(mediaMarkerTypes);

export function isMediaMarkerType(value: unknown): value is MediaMarkerType {
	return MEDIA_MARKER_TYPE_SET.has(value);
}

export const mediaMarkerSources = ["automatic", "manual", "plugin"] as const;

export type MediaMarkerSource = (typeof mediaMarkerSources)[number];

// Explicit tuples, not `.map(t.Literal)`: an array union widens to `TUnion<TLiteral<...>[]>` in the
// emitted declarations, which collapses Elysia's derived body/response types to `never` in consumers.
// The parity test in media-markers.test.ts pins these literals to the arrays above.
const MediaMarkerTypeSchema = t.Union([
	t.Literal("intro"),
	t.Literal("credits"),
	t.Literal("recap"),
	t.Literal("chapter"),
	t.Literal("highlight"),
]);

const MediaMarkerSourceSchema = t.Union([t.Literal("automatic"), t.Literal("manual"), t.Literal("plugin")]);

export const MediaMarkerSchema = t.Object(
	{
		id: t.String(),
		mediaFileId: t.String(),
		type: MediaMarkerTypeSchema,
		startSeconds: t.Number({ minimum: 0 }),
		endSeconds: t.Number({ minimum: 0 }),
		label: t.Nullable(t.String()),
		source: MediaMarkerSourceSchema,
		pluginId: t.Nullable(t.String()),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "MediaMarker" },
);

export type MediaMarker = typeof MediaMarkerSchema.static;

/** Filters of the admin marker list; each one narrows the result on the server. `q` matches label, file id, plugin id and type. */
export const MediaMarkerFiltersSchema = t.Object(
	{
		type: t.Optional(MediaMarkerSchema.properties.type),
		source: t.Optional(MediaMarkerSchema.properties.source),
		q: t.Optional(t.String({ maxLength: 200 })),
	},
	{ $id: "MediaMarkerFilters" },
);

export type MediaMarkerFilters = typeof MediaMarkerFiltersSchema.static;

/** Query of the admin `GET /markers` list: the marker filters plus offset paging (`page` from 1, `limit` 1–1000). */
export const MediaMarkerListQuerySchema = t.Composite(
	[
		MediaMarkerFiltersSchema,
		t.Object({
			page: t.Optional(t.IntegerString({ minimum: 1 })),
			limit: t.Optional(t.IntegerString({ minimum: 1, maximum: 1000 })),
		}),
	],
	{ $id: "MediaMarkerListQuery" },
);

export type MediaMarkerListQuery = typeof MediaMarkerListQuerySchema.static;

export const CreateMediaMarkerSchema = t.Object(
	{
		type: MediaMarkerTypeSchema,
		startSeconds: t.Number({ minimum: 0 }),
		endSeconds: t.Number({ minimum: 0 }),
		label: t.Optional(t.String()),
		source: t.Optional(MediaMarkerSourceSchema),
		pluginId: t.Optional(t.String()),
	},
	{ $id: "CreateMediaMarker" },
);

export type CreateMediaMarker = typeof CreateMediaMarkerSchema.static;

/** A plugin marker with the host-owned producer identity (`source: "plugin"`, calling plugin id) stamped on it. */
export type HostOwnedCreateMediaMarker = CreateMediaMarker & {
	readonly source: "plugin";
	readonly pluginId: string;
};

/** Outcome of validating the markers a plugin hands its host before branding them with its plugin id. */
export type PluginMarkersValidation =
	| { readonly ok: true; readonly markers: readonly HostOwnedCreateMediaMarker[] }
	| { readonly ok: false; readonly reason: "not-array" }
	| { readonly ok: false; readonly reason: "invalid-marker"; readonly index: number; readonly type: unknown };

/**
 * Pure validator shared by the server marker capability and the in-memory test
 * host: the input must be an array of records whose `type` is one of
 * {@link mediaMarkerTypes} and whose `startSeconds`/`endSeconds` are finite
 * with `0 <= startSeconds <= endSeconds`. A valid marker is returned as a
 * fresh object with the host-owned `source: "plugin"` and calling `pluginId`,
 * so a plugin cannot spoof another plugin's or a manual marker's ownership.
 */
export function validatePluginMarkers(pluginId: string, markers: unknown): PluginMarkersValidation {
	if (!Array.isArray(markers)) return { ok: false, reason: "not-array" };

	const validated: HostOwnedCreateMediaMarker[] = [];
	for (const [index, raw] of markers.entries()) {
		if (!isRecord(raw)) return { ok: false, reason: "invalid-marker", index, type: undefined };

		const { type, startSeconds, endSeconds } = raw;
		if (
			!isMediaMarkerType(type) ||
			typeof startSeconds !== "number" ||
			typeof endSeconds !== "number" ||
			!Number.isFinite(startSeconds) ||
			!Number.isFinite(endSeconds) ||
			startSeconds < 0 ||
			endSeconds < startSeconds
		) {
			return { ok: false, reason: "invalid-marker", index, type };
		}

		validated.push({
			type,
			startSeconds,
			endSeconds,
			...(typeof raw.label === "string" ? { label: raw.label } : {}),
			source: "plugin",
			pluginId,
		});
	}

	return { ok: true, markers: validated };
}

/** What a marker import replaced: the media files it named and the markers written. */
export const MarkerImportResultSchema = t.Object(
	{
		mediaFiles: t.Integer({ minimum: 0 }),
		markers: t.Integer({ minimum: 0 }),
	},
	{ $id: "MarkerImportResult" },
);

export type MarkerImportResult = typeof MarkerImportResultSchema.static;

export const SetMediaMarkersSchema = t.Object(
	{
		markers: t.Array(CreateMediaMarkerSchema),
	},
	{ $id: "SetMediaMarkers" },
);
