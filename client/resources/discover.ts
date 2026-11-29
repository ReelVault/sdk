import type {
	DiscoverQuery,
	DiscoverSection,
	DiscoverViewResponse,
	RandomPick,
	RandomPickQuery,
	Top10Query,
	Top10Response,
	UpcomingPage,
	UpcomingQuery,
} from "@sdk/common/discover.types";
import type { FieldsQuery } from "@sdk/common/fields";
import { BaseResource } from "../core/base-client";

export type {
	DiscoverCard,
	DiscoverQuery,
	DiscoverSection,
	DiscoverViewResponse,
	RandomPick,
	RandomPickQuery,
	Top10Item,
	Top10Query,
	Top10Response,
	Top10Window,
	UpcomingPage,
	UpcomingQuery,
} from "@sdk/common/discover.types";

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

	/** Server-wide top 10 by completed plays in the trailing week or month. */
	getTop10(query?: Top10Query): Promise<Top10Response> {
		return this._get("/discover/top10", { query });
	}
}
