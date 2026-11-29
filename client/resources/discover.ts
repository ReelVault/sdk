import type { DiscoverQuery, DiscoverSection, DiscoverViewResponse } from "@sdk/common/discover.types";
import type { FieldsQuery } from "@sdk/common/fields";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/pagination";
import { BaseResource } from "../core/base-client";

export type { DiscoverQuery, DiscoverSection, DiscoverViewResponse } from "@sdk/common/discover.types";

/** One card of the upcoming calendar or the random pick. */
export interface DiscoverCard {
	id: string;
	type: "movie" | "episode";
	title: string;
	subtitle: string | null;
	imagePath: string | null;
	year: number | null;
	airDate: string | null;
	seasonNumber: number | null;
	episodeNumber: number | null;
	absoluteNumber: number | null;
	available: boolean;
}

export interface UpcomingQuery extends PaginationQuery {
	/** Inclusive UTC date (`YYYY-MM-DD`). */
	from?: string | undefined;
	to?: string | undefined;
	libraryId?: string | undefined;
	type?: "movie" | "episode" | "any" | undefined;
}

export type UpcomingPage = PaginatedResponse<DiscoverCard>;

export interface RandomPickQuery {
	type?: "movie" | "episode" | "any" | undefined;
	unwatched?: boolean | undefined;
	libraryId?: string | undefined;
	genreId?: string | undefined;
}

export interface RandomPick extends DiscoverCard {
	reason: "random" | "unwatched";
	source: "library";
}

export class DiscoverClient extends BaseResource {
	/** `fields` selects columns of every metadata item; `sections` limits which arrays come back (all when omitted). */
	getDiscoverView<F extends string = string, S extends DiscoverSection = DiscoverSection>(
		query?: DiscoverQuery<S> & FieldsQuery<F>,
	): Promise<DiscoverViewResponse<F, S>> {
		return this._get("/discover", { query });
	}

	/** Calendar of movies and episodes with release or air dates in the given UTC date range. */
	getUpcoming(query?: UpcomingQuery): Promise<UpcomingPage> {
		return this._get("/discover/upcoming", { query });
	}

	/** Picks one playable title, optionally excluding what the active profile watched. */
	getRandom(query?: RandomPickQuery): Promise<RandomPick> {
		return this._get("/discover/random", { query });
	}
}
