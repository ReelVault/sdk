import type {
	DiscoverListQuery,
	DiscoverTitlesResponse,
	RandomPick,
	RandomPickQuery,
	Top10Query,
	Top10Response,
	UpcomingPage,
	UpcomingQuery,
} from "@sdk/common/discover.types";
import type { FieldsQuery } from "@sdk/common/fields";
import { BaseResource } from "../core/base-resource";

export class DiscoverClient extends BaseResource {
	/** Titles recommended to the active profile; `include: ["reasons"]` adds why each was picked, `["state"]` the profile's `MetadataState` per row. */
	listRecommendations<F extends string = string>(query?: DiscoverListQuery & FieldsQuery<F>): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/recommendations", { query });
	}

	/** Titles most reached by viewers on this server right now; `include: ["state"]` adds the profile's `MetadataState` per row. */
	listTrending<F extends string = string>(
		query?: Omit<DiscoverListQuery, "include"> & { include?: Array<"state"> | undefined } & FieldsQuery<F>,
	): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/trending", { query });
	}

	/** Recently added titles, with the new-content call-outs; `include: ["state"]` adds the profile's `MetadataState` per row. */
	listRecentlyAdded<F extends string = string>(
		query?: Omit<DiscoverListQuery, "include"> & { include?: Array<"state"> | undefined } & FieldsQuery<F>,
	): Promise<DiscoverTitlesResponse<F>> {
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

	/** Server-wide top 10 by completed plays in the trailing week or month. */
	getTop10(query?: Top10Query): Promise<Top10Response> {
		return this._get("/discover/popular", { query });
	}
}
