import type { FieldsQuery } from "@sdk/common/contract/fields";
import type {
	DiscoverListQuery,
	DiscoverStateQuery,
	DiscoverTitlesResponse,
	RandomPick,
	RandomPickQuery,
	Top10Query,
	Top10Response,
	UpcomingPage,
	UpcomingQuery,
} from "@sdk/common/discover.types";
import { BaseResource } from "../core/base-resource";

export class DiscoverClient extends BaseResource {
	/** Titles recommended to the active profile; `include: ["reasons"]` adds why each was picked, `["state"]`/`["images"]`/`["genres"]` that fragment per row. */
	listRecommendations<F extends string = string>(query?: DiscoverListQuery & FieldsQuery<F>): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/recommendations", { query });
	}

	/** Titles most reached by viewers on this server right now; `include` adds the asked `state`, `images` or `genres` fragment per row. */
	listTrending<F extends string = string>(query?: DiscoverStateQuery & FieldsQuery<F>): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/trending", { query });
	}

	/** Recently added titles, with the new-content call-outs; `include` adds the asked `state`, `images` or `genres` fragment per row. */
	listRecentlyAdded<F extends string = string>(query?: DiscoverStateQuery & FieldsQuery<F>): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/recently-added", { query });
	}

	/** Calendar of movies and episodes with release or air dates in the given UTC date range. */
	getUpcoming(query?: UpcomingQuery): Promise<UpcomingPage> {
		return this._get("/calendar", { query });
	}

	/** Picks one playable title, optionally excluding what the active profile watched. */
	getRandom(query?: RandomPickQuery): Promise<RandomPick> {
		return this._get("/discover/random", { query });
	}

	/** Server-wide top 10 by completed plays in the trailing week or month; `include` adds the asked `state`, `images` or `genres` fragment per card. */
	getTop10(query?: Top10Query): Promise<Top10Response> {
		return this._get("/discover/popular", { query });
	}
}
