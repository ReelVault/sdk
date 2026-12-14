import type { CollectionWithRelations } from "./collection.types";
import { ResourceActionsSchema } from "./contract/actions";
import type { SelectFields } from "./contract/fields";
import { EpisodeWithRelationsSchema } from "./episode.types";
import { MediaFileSchema } from "./media-file.types";
import { type MetadataWithRelation, MetadataWithRelationSchema } from "./metadata.types";
import { MetadataPlaybackProgressSchema } from "./playback-progress.types";
import { t } from "./schema-t";
import { SeasonSchema } from "./season.types";
import { SmartPlaySuggestionSchema } from "./smart-play";

/**
 * The 1.6 details-view composite (`GET /metadata/:id/details-view`), kept only
 * so the server's compatibility layer can answer requests from 1.6 clients.
 * This entry is not part of the public SDK contract: clients must not import
 * it, it carries no stability promise, and it is removed without a major bump
 * once the server drops the compat routes. The 1.7 client reads a title with
 * `GET /metadata/:id` and its `include` fragments instead.
 */
export const SeasonWithEpisodesSchema = t.Composite(
	[
		SeasonSchema,
		t.Object({
			episodes: t.Array(EpisodeWithRelationsSchema),
		}),
	],
	{ $id: "SeasonWithEpisodes" },
);

export type SeasonWithEpisodes = typeof SeasonWithEpisodesSchema.static;

export const MetadataDetailsViewResponseUserStateSchema = t.Object(
	{
		inDefaultList: t.Boolean(),
		/** The profile's rating: 0 (disliked), 1 (liked) or 2 (loved); null when unrated. */
		rating: t.Nullable(t.Number()),
		isWatched: t.Boolean(),
		progress: t.Nullable(MetadataPlaybackProgressSchema),
	},
	{ $id: "MetadataDetailsViewResponseUserState" },
);

export type MetadataDetailsViewResponseUserState = typeof MetadataDetailsViewResponseUserStateSchema.static;

/** Composite view for the movie / TV show details screen. */
export const MetadataDetailsViewResponseSchema = t.Object(
	{
		metadata: MetadataWithRelationSchema,
		mediaFiles: t.Array(MediaFileSchema),
		seasons: t.Array(SeasonWithEpisodesSchema),
		userState: MetadataDetailsViewResponseUserStateSchema,
		// Server-resolved smart play (resume/next episode) for this title.
		smartPlay: t.Nullable(SmartPlaySuggestionSchema),
		/** Server-owned policy for this title; `userState` already carries the facts, so state is not duplicated here. */
		actions: t.Optional(ResourceActionsSchema),
	},
	{ $id: "MetadataDetailsViewResponse" },
);

export type MetadataDetailsViewResponse = typeof MetadataDetailsViewResponseSchema.static;

/**
 * Optional sections of the details view. `similar` and `collection` are the new
 * related-title reads; the other four are the existing aggregate. `metadata`,
 * `specialsCount` and `actions` are always returned. Progress stays inside
 * `userState.progress`; there is no top-level history.
 */
export type DetailsViewSection = "similar" | "collection" | "mediaFiles" | "seasons" | "smartPlay" | "userState";

/**
 * Query of `GET /metadata/:id/details-view`. `fields` selects columns of
 * `metadata` and `similar` items only (comma-separated field paths). `include`
 * limits which sections are computed and returned; omitting it returns all of
 * them, as before.
 */
export interface MetadataDetailsViewQuery<I extends DetailsViewSection = DetailsViewSection> {
	fields?: string | undefined;
	include?: I[] | undefined;
}

interface DetailsSectionValues<F extends string> {
	similar: Array<SelectFields<MetadataWithRelation, F>>;
	collection: CollectionWithRelations | null;
	mediaFiles: MetadataDetailsViewResponse["mediaFiles"];
	seasons: MetadataDetailsViewResponse["seasons"];
	smartPlay: MetadataDetailsViewResponse["smartPlay"];
	userState: MetadataDetailsViewResponse["userState"];
}

/**
 * Details view with projected metadata rows. Sections named in `include` are
 * present; every other section is optional because the server omits it. The
 * server always sends `specialsCount`. Without `fields`, `metadata` and
 * `similar` are full `MetadataWithRelation` rows.
 */
export type MetadataDetailsView<F extends string = string, I extends DetailsViewSection = DetailsViewSection> = Pick<
	MetadataDetailsViewResponse,
	"actions"
> & {
	metadata: SelectFields<MetadataWithRelation, F>;
	specialsCount: number;
} & Pick<DetailsSectionValues<F>, I> &
	Partial<Pick<DetailsSectionValues<F>, Exclude<DetailsViewSection, I>>>;
