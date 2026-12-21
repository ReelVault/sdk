import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { ResourceActionsSchema } from "./contract/actions";
import type { FieldsQuery } from "./contract/fields";
import type { CursorPaginationQuery } from "./contract/pagination";
import { ImageSchema } from "./image.types";
import { MediaFileSchema } from "./media-file.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";
import { PlaybackStatusSchema } from "./stream";

export const EpisodeSchema = EntitySchema(
	t.Object({
		id: t.String(),
		stableKey: t.String(),
		seasonId: t.String(),
		imageId: t.Nullable(t.String()),
		episodeType: t.Union([t.Literal("regular"), t.Literal("special")]),
		episodeNumber: t.Integer(),
		absoluteNumber: t.Nullable(t.Integer()),
		title: t.Nullable(t.String()),
		overview: t.Nullable(t.String()),
		airDate: t.Nullable(t.String()),
	}),
	"Episode",
);

export type Episode = typeof EpisodeSchema.static;

export const EpisodeTypeSchema = EpisodeSchema.properties.episodeType;

export type EpisodeType = typeof EpisodeTypeSchema.static;

export const EpisodeWithRelationsSchema = t.Composite(
	[
		EpisodeSchema,
		t.Object({
			mediaFiles: t.Array(MediaFileSchema),
			/**
			 * The server-chosen media file to play when the client does not pick a
			 * version itself (the server's preferred-file rule: the default file,
			 * else the newest `updatedAt`), so clients stop deriving it with
			 * `isDefault ?? files[0]`. Absent when the server has not resolved one
			 * (additive rollout); null when no media file is available to play.
			 */
			preferredMediaFileId: t.Optional(t.Nullable(t.String())),
		}),
	],
	{ $id: "EpisodeWithRelations" },
);

export type EpisodeWithRelations = typeof EpisodeWithRelationsSchema.static;

/** The `include` values `GET /episodes` and `GET /episodes/:id` accept; every fragment is off by default. */
export const EPISODE_INCLUDES = ["state", "mediaFiles", "images", "actions"] as const;

export type EpisodeInclude = (typeof EPISODE_INCLUDES)[number];

/** The active profile's watch state of one episode, returned by `GET /episodes/:id` as `state` when `include=state`. */
export const EpisodeStateSchema = t.Object(
	{
		status: PlaybackStatusSchema,
		progressPercent: t.Nullable(t.Integer({ minimum: 0, maximum: 100 })),
	},
	{ $id: "EpisodeState" },
);

export type EpisodeState = typeof EpisodeStateSchema.static;

/** Query of `GET /episodes/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type EpisodeByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: EpisodeInclude[] | undefined };

/**
 * `GET /episodes/:id` response: the frozen core row always, and each `include`
 * fragment — media files, watch state, actions — only when its value was requested.
 * `preferredMediaFileId` is not an `include`: the server-chosen file among
 * `mediaFiles` (see `EpisodeWithRelations`), sent alongside them when the
 * server resolves the episode's files and absent otherwise.
 */
export const EpisodeByIdResponseSchema = t.Composite(
	[
		EpisodeSchema,
		t.Object({
			mediaFiles: t.Optional(t.Array(MediaFileSchema)),
			preferredMediaFileId: EpisodeWithRelationsSchema.properties.preferredMediaFileId,
			images: t.Optional(
				t.Array(
					t.Object({
						imageType: t.String(),
						data: t.Nullable(ImageSchema),
					}),
				),
			),
			state: t.Optional(EpisodeStateSchema),
			actions: t.Optional(ResourceActionsSchema),
		}),
	],
	{ $id: "EpisodeByIdResponse" },
);

export type EpisodeByIdResponse = typeof EpisodeByIdResponseSchema.static;

/** Query of `GET /episodes`: cursor-capable paging, `fields` projection, filters, sorting and the opt-in `include` fragments. */
export type EpisodeListQuery<F extends string = string> = CursorPaginationQuery &
	FieldsQuery<F> &
	EpisodeFilters &
	EpisodeSorting & { include?: EpisodeInclude[] | undefined };

export const EpisodeFiltersSchema = t.Object(
	{
		seasonId: t.Optional(t.String()),
		metadataId: t.Optional(t.String()),
		episodeNumber: t.Optional(t.Number()),
		title: t.Optional(t.String()),
		type: t.Optional(EpisodeTypeSchema),
		airDate: t.Optional(t.String()),
	},
	{ $id: "EpisodeFilters" },
);

export type EpisodeFilters = typeof EpisodeFiltersSchema.static;

export const EpisodeSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(
				t.Union([t.Literal("title"), t.Literal("episodeNumber"), t.Literal("airDate"), t.Literal("createdAt"), t.Literal("updatedAt")]),
			),
		}),
	],
	{ $id: "EpisodeSorting" },
);

export type EpisodeSorting = typeof EpisodeSortingSchema.static;
