import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { ResourceActionsSchema } from "./contract/actions";
import type { FieldsQuery } from "./contract/fields";
import { BooleanFilterSchema } from "./contract/filters";
import type { PaginationQuery } from "./contract/pagination";
import { LibraryTypeSchema } from "./library-type";
import { MediaChapterListSchema } from "./media-chapters";
import { MetadataStateSchema } from "./metadata-state";
import { PlaybackArtifactSchema } from "./playback-artifacts";
import { t } from "./schema-t";
import { EntitySchema, WireTimestamp } from "./schema-utils";
import { SubtitleEntitySchema, SubtitleTrackFlagProperties } from "./subtitle-entity.types";

export const EmbeddedSubtitleSchema = t.Object(
	{
		language: t.String(),
		label: t.Nullable(t.String()),
		format: t.String(),
		streamIndex: t.Integer({ minimum: 0 }),
		...SubtitleTrackFlagProperties,
	},
	{ $id: "EmbeddedSubtitle" },
);

/**
 * The media-file core every signed-in client may read: the public ids, the
 * display name and technical counters a file row shows. The absolute server
 * path is administrator configuration (`MediaFileConfiguration`), never core —
 * the same rule `PluginMediaFile` already states for plugins.
 */
export const MediaFileSchema = t.Object(
	{
		id: t.String(),
		libraryId: t.String(),
		metadataId: t.String(),
		movieId: t.Nullable(t.String()),
		episodeId: t.Nullable(t.String()),
		fileName: t.String(),
		formatName: t.Nullable(t.String()),
		duration: t.Nullable(t.Integer({ minimum: 0 })),
		size: t.Nullable(t.Integer({ minimum: 0 })),
		sourceMtimeMs: t.Nullable(t.Integer({ minimum: 0 })),
		bitRate: t.Nullable(t.Integer({ minimum: 0 })),
		source: t.Nullable(t.String()),
		edition: t.Nullable(t.String()),
		qualityTag: t.Nullable(t.String()),
		isDefault: t.Boolean(),
		isEnabled: t.Boolean(),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "MediaFile" },
);

export type MediaFile = typeof MediaFileSchema.static;

/** Administrator-only fragment of a media file (`include=configuration`): the absolute path on the server. */
export const MediaFileConfigurationSchema = t.Object({ filePath: t.String() }, { $id: "MediaFileConfiguration" });

export type MediaFileConfiguration = typeof MediaFileConfigurationSchema.static;

export const MediaFileVideoStreamSchema = t.Object(
	{
		mediaFileId: t.String(),
		index: t.Integer({ minimum: 0 }),
		codecName: t.String(),
		codecLongName: t.Nullable(t.String()),
		profile: t.Nullable(t.String()),
		width: t.Integer({ minimum: 1 }),
		height: t.Integer({ minimum: 1 }),
		pixelFormat: t.Nullable(t.String()),
		/** HDR markers — `smpte2084` (HDR10), `arib-std-b67` (HLG); NULL when untagged/pre-2020 content. */
		colorTransfer: t.Nullable(t.String()),
		colorPrimaries: t.Nullable(t.String()),
		colorSpace: t.Nullable(t.String()),
		/** Probed color range (e.g. `tv`/`pc`); null when it could not be probed. */
		colorRange: t.Nullable(t.String()),
		/** Dolby Vision profile from the DOVI configuration record; NULL when not DV. */
		doviProfile: t.Nullable(t.Integer({ minimum: 0 })),
		frameRate: t.Nullable(t.String()),
		bitRate: t.Nullable(t.Integer({ minimum: 0 })),
		language: t.Nullable(t.String()),
		title: t.Nullable(t.String()),
		isDefault: t.Boolean(),
		isForced: t.Boolean(),
	},
	{ $id: "MediaFileVideoStream" },
);

export const MediaFileAudioStreamSchema = t.Object(
	{
		mediaFileId: t.String(),
		index: t.Integer({ minimum: 0 }),
		codecName: t.String(),
		codecLongName: t.Nullable(t.String()),
		channels: t.Integer({ minimum: 1 }),
		channelLayout: t.Nullable(t.String()),
		sampleRate: t.Nullable(t.Integer({ minimum: 1 })),
		bitRate: t.Nullable(t.Integer({ minimum: 0 })),
		language: t.Nullable(t.String()),
		title: t.Nullable(t.String()),
		isDefault: t.Boolean(),
		isForced: t.Boolean(),
		isCommentary: t.Boolean(),
		/** Audio description track for visually impaired viewers. */
		isVisualImpaired: t.Boolean(),
	},
	{ $id: "MediaFileAudioStream" },
);

const librarySchema = EntitySchema(t.Object({ id: t.String(), name: t.String(), type: LibraryTypeSchema }), "MediaFileLibrary");

export const MediaFileWithRelationSchema = t.Composite(
	[
		MediaFileSchema,
		t.Object({
			videoStreams: t.Array(MediaFileVideoStreamSchema),
			audioStreams: t.Array(MediaFileAudioStreamSchema),
			subtitles: t.Array(SubtitleEntitySchema),
			/** Projected counts let list views show track totals without hydrating the stream rows. */
			audioStreamCount: t.Optional(t.Integer({ minimum: 0 })),
			subtitleCount: t.Optional(t.Integer({ minimum: 0 })),
			library: librarySchema,
			/** Server-owned policy for the detail view; list rows keep the lean `MediaFileSchema`. */
			actions: t.Optional(ResourceActionsSchema),
		}),
	],
	{ $id: "MediaFileWithRelation" },
);

export type MediaFileWithRelation = typeof MediaFileWithRelationSchema.static;

/** The `include` values `GET /media-files/:id` accepts; every fragment is off by default. `configuration` (the server path) is administrator-only. */
export const MEDIA_FILE_INCLUDES = ["state", "actions", "streams", "artifacts", "chapters", "configuration"] as const;

export type MediaFileInclude = (typeof MEDIA_FILE_INCLUDES)[number];

/** Query of `GET /media-files/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type MediaFileByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: MediaFileInclude[] | undefined };

/**
 * `GET /media-files/:id` response: the frozen core row always, and each
 * `include` fragment only when its value was requested — the profile's title
 * state (`state`), the actions the caller may run (`actions`), the file's
 * video, audio and subtitle tracks (`streams`), its generated artifacts
 * (`artifacts`), its container chapters (`chapters`) or, for administrators,
 * its absolute server path (`configuration`).
 */
export const MediaFileByIdResponseSchema = t.Composite(
	[
		MediaFileSchema,
		t.Object({
			state: t.Optional(MetadataStateSchema),
			actions: t.Optional(ResourceActionsSchema),
			videoStreams: t.Optional(MediaFileWithRelationSchema.properties.videoStreams),
			audioStreams: t.Optional(MediaFileWithRelationSchema.properties.audioStreams),
			subtitles: t.Optional(MediaFileWithRelationSchema.properties.subtitles),
			audioStreamCount: MediaFileWithRelationSchema.properties.audioStreamCount,
			subtitleCount: MediaFileWithRelationSchema.properties.subtitleCount,
			artifacts: t.Optional(t.Array(PlaybackArtifactSchema)),
			chapters: t.Optional(MediaChapterListSchema),
			configuration: t.Optional(MediaFileConfigurationSchema),
		}),
	],
	{ $id: "MediaFileByIdResponse" },
);

export type MediaFileByIdResponse = typeof MediaFileByIdResponseSchema.static;

/**
 * `GET /media-files` row: the frozen core row always, and each `include`
 * fragment only when requested, as for the by-id read. The projected stream
 * counts ride along when `fields` asks for them, without the stream rows.
 */
export const MediaFileListItemSchema = t.Composite(
	[
		MediaFileSchema,
		t.Object({
			state: t.Optional(MetadataStateSchema),
			actions: t.Optional(ResourceActionsSchema),
			videoStreams: t.Optional(MediaFileWithRelationSchema.properties.videoStreams),
			audioStreams: t.Optional(MediaFileWithRelationSchema.properties.audioStreams),
			subtitles: t.Optional(MediaFileWithRelationSchema.properties.subtitles),
			artifacts: t.Optional(t.Array(PlaybackArtifactSchema)),
			chapters: t.Optional(MediaChapterListSchema),
			configuration: t.Optional(MediaFileConfigurationSchema),
			audioStreamCount: MediaFileWithRelationSchema.properties.audioStreamCount,
			subtitleCount: MediaFileWithRelationSchema.properties.subtitleCount,
		}),
	],
	{ $id: "MediaFileListItem" },
);

export type MediaFileListItem = typeof MediaFileListItemSchema.static;

/** Query of `GET /media-files`: filters, sorting, `fields` projection and the opt-in `include` fragments. */
export type MediaFileListQuery<F extends string = string> = PaginationQuery &
	FieldsQuery<F> &
	MediaFileFilters &
	MediaFileSorting & { include?: MediaFileInclude[] | undefined };

export const CreateMediaFileSchema = t.Composite(
	[
		t.Composite([
			t.Omit(MediaFileSchema, ["id", "createdAt", "updatedAt", "isDefault"]),
			t.Object({ isDefault: t.Optional(t.Boolean()), filePath: t.String() }),
		]),
		t.Object({
			subtitles: t.Optional(t.Array(EmbeddedSubtitleSchema)),
			videoStreams: t.Array(t.Omit(MediaFileVideoStreamSchema, ["mediaFileId"])),
			audioStreams: t.Array(t.Omit(MediaFileAudioStreamSchema, ["mediaFileId"])),
		}),
	],
	{ $id: "CreateMediaFile" },
);

export type CreateMediaFile = typeof CreateMediaFileSchema.static;

export const UpdateMediaFileSchema = t.Object(
	{
		edition: t.Optional(t.Nullable(t.String())),
		qualityTag: t.Optional(t.Nullable(t.String())),
		source: t.Optional(t.Nullable(t.String())),
		isEnabled: t.Optional(t.Boolean()),
		isDefault: t.Optional(t.Boolean()),
	},
	{ $id: "UpdateMediaFile" },
);

export type UpdateMediaFile = typeof UpdateMediaFileSchema.static;

export const ReassignMediaFileSchema = t.Object(
	{
		targetMetadataId: t.Optional(t.String()),
		episodeId: t.Optional(t.String()),
		providerId: t.Optional(t.String()),
		externalId: t.Optional(t.String()),
		seasonNumber: t.Optional(t.IntegerString({ minimum: 0 })),
		episodeNumber: t.Optional(t.IntegerString({ minimum: 0 })),
	},
	{ $id: "ReassignMediaFile" },
);

export type ReassignMediaFile = typeof ReassignMediaFileSchema.static;

/** Body of `POST /media-files/:id/verify`: how long the integrity decode may run, in seconds. */
export const MediaFileScanBodySchema = t.Object(
	{
		durationSeconds: t.Optional(t.Nullable(t.IntegerString({ minimum: 1, maximum: 3_600 }))),
	},
	{ $id: "MediaFileScanBody" },
);

export type MediaFileScanBody = typeof MediaFileScanBodySchema.static;

export const MediaFileFiltersSchema = t.Object(
	{
		libraryId: t.Optional(t.String()),
		metadataId: t.Optional(t.String()),
		movieId: t.Optional(t.String()),
		episodeId: t.Optional(t.String()),
		filePath: t.Optional(t.String()),
		fileName: t.Optional(t.String()),

		// 1.4.0 catalog filters. Technical columns may not all be indexed yet, but
		// the contract is stable so the server can add handlers without a client change.
		q: t.Optional(t.String({ maxLength: 200 })),
		available: t.Optional(BooleanFilterSchema),
		sizeFrom: t.Optional(t.Numeric()),
		sizeTo: t.Optional(t.Numeric()),
		durationFrom: t.Optional(t.Numeric()),
		durationTo: t.Optional(t.Numeric()),
		bitrateFrom: t.Optional(t.Numeric()),
		bitrateTo: t.Optional(t.Numeric()),
		formatName: t.Optional(t.String()),
		isDefault: t.Optional(BooleanFilterSchema),
		isEnabled: t.Optional(BooleanFilterSchema),
		addedFrom: t.Optional(WireTimestamp),
		addedTo: t.Optional(WireTimestamp),
		resolution: t.Optional(t.String()),
		hdr: t.Optional(t.String()),
		videoCodec: t.Optional(t.String()),
		audioCodec: t.Optional(t.String()),
		audioLanguage: t.Optional(t.String()),
		subtitleLanguage: t.Optional(t.String()),
	},
	{ $id: "MediaFileFilters" },
);

export type MediaFileFilters = typeof MediaFileFiltersSchema.static;

export const MediaFileSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(
				t.Union([
					t.Literal("fileName"),
					t.Literal("filePath"),
					t.Literal("size"),
					t.Literal("createdAt"),
					t.Literal("updatedAt"),
					t.Literal("duration"),
					t.Literal("bitRate"),
					t.Literal("resolution"),
				]),
			),
		}),
	],
	{ $id: "MediaFileSorting" },
);

export type MediaFileSorting = typeof MediaFileSortingSchema.static;

export const MediaFileAuditReasonSchema = t.Object(
	{
		code: t.Union([
			t.Literal("sequel_mismatch"),
			t.Literal("year_mismatch"),
			t.Literal("title_mismatch"),
			t.Literal("episode_mismatch"),
			t.Literal("season_mismatch"),
			t.Literal("low_confidence"),
		]),
		/** Interpolation values — the frontend renders the translated reason. */
		params: t.Optional(t.Record(t.String(), t.Union([t.String(), t.Number(), t.Boolean(), t.Null()]))),
		severity: t.Union([t.Literal("high"), t.Literal("medium"), t.Literal("low")]),
	},
	{ $id: "MediaFileAuditReason" },
);

export type MediaFileAuditReason = typeof MediaFileAuditReasonSchema.static;
