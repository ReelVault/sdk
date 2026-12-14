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
import type { MetadataImageTypesQuery } from "@sdk/common/metadata-images";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class DiscoverClient extends BaseResource {
	/** Titles recommended to the active profile; `include: ["reasons"]` adds why each was picked, `["state"]`/`["images"]`/`["genres"]`/`["rating"]` that fragment per row. */
	listRecommendations<F extends string = string>(
		query?: DiscoverListQuery & FieldsQuery<F> & MetadataImageTypesQuery,
		requestOptions?: RequestOptions,
	): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/recommendations", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Titles most reached by viewers on this server right now; `include` adds the asked `state`, `images`, `genres` or `rating` fragment per row. */
	listTrending<F extends string = string>(
		query?: DiscoverStateQuery & FieldsQuery<F> & MetadataImageTypesQuery,
		requestOptions?: RequestOptions,
	): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/trending", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Recently added titles, with the new-content call-outs; `include` adds the asked `state`, `images`, `genres` or `rating` fragment per row. */
	listRecentlyAdded<F extends string = string>(
		query?: DiscoverStateQuery & FieldsQuery<F> & MetadataImageTypesQuery,
		requestOptions?: RequestOptions,
	): Promise<DiscoverTitlesResponse<F>> {
		return this._get("/discover/recently-added", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Calendar of movies and episodes with release or air dates in the given UTC date range. */
	listUpcoming(query?: UpcomingQuery, requestOptions?: RequestOptions): Promise<UpcomingPage> {
		return this._get("/calendar", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Picks one playable title, optionally excluding what the active profile watched. */
	getRandom(query?: RandomPickQuery, requestOptions?: RequestOptions): Promise<RandomPick> {
		return this._get("/discover/random", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Server-wide top 10 by completed plays in the trailing week or month; `include` adds the asked `state`, `images`, `genres` or `rating` fragment per card, and `fields` projects each card. */
	listTop10<F extends string = string>(
		query?: Omit<Top10Query, "fields"> & FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<Top10Response<F>> {
		return this._get("/discover/popular", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
