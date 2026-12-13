import type { Logger } from "../common/logger";
import type { CatalogMediaType } from "../common/media";
import type { PluginFetch } from "./http";

export interface ProviderSearchResult {
	externalId: string;
	title: string;
	originalTitle?: string | undefined;
	originalLanguage?: string | undefined;
	releaseDate: string;
	posterPath?: string | undefined;
	backdropPath?: string | undefined;
	overview?: string | undefined;
	popularity?: number | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
}

/**
 * Image kinds a provider may return. The wider read-side `ArtworkKind`
 * (`common/metadata`) also names `thumbnail` (a generated variant) and
 * `profile` (person artwork); providers do not return those.
 */
export type ProviderImageType = "poster" | "backdrop" | "logo";

/**
 * Provider-namespaced external identifiers, e.g. `{ imdb: "tt0816692", tmdb: "157336", mal: "5114" }`.
 * Keys are provider ids / namespaces, values are that provider's id for the entity. This keeps the
 * server independent of any single metadata source (TMDB, IMDb, TVDB, AniList, MAL, …).
 */
export type ExternalIdentifiers = Readonly<Record<string, string>>;

export type ProviderMediaType = "movie" | "tv_show";

export interface ExternalIdentifierAwareProvider<TMetadata> {
	getDetailsByExternalIds(type: ProviderMediaType, identifiers: ExternalIdentifiers): Promise<TMetadata | null>;
}

export interface ProviderImageResult {
	url: string;
	type: ProviderImageType;
	width?: number | undefined;
	height?: number | undefined;
	language?: string | undefined;
	score?: number | undefined;
}

export type ProviderPersonGender = "male" | "female" | "other";

/**
 * A single external rating contributed by a metadata provider. Providers may
 * expose several sources at once (e.g. OMDb returns IMDb, Rotten Tomatoes and
 * Metacritic in one response). `source` is a stable machine id used for
 * de-duplication and merging across providers.
 */
export interface ProviderRating {
	source: string;
	label?: string | undefined;
	value: number;
	maxValue?: number | undefined;
	votes?: number | undefined;
	url?: string | undefined;
}

export interface ProviderResultCollection {
	id: string;
	name: string;
}

export interface ProviderResultCast {
	id: string;
	role: string;
	character: string;
	order: number;
	name: string;
	profilePath?: string | undefined;
	gender?: ProviderPersonGender | null | undefined;
	popularity?: number | undefined;
}

export interface ProviderResultCrew {
	id: string;
	job: string;
	department: string;
	name: string;
	profilePath?: string | undefined;
	gender?: ProviderPersonGender | null | undefined;
	popularity?: number | undefined;
}

export interface ProviderResultKeyword {
	id: string;
	name: string;
}

export interface ProviderResultGenre {
	id: string;
	name: string;
}

export interface ProviderResultProductionCompany {
	id: string;
	name: string;
}

/**
 * Curated discovery feed a provider may expose on top of search/details.
 * Categories map to the provider's own endpoints; providers that do not
 * support a category omit it (`discover` returns null / empty items).
 */
export type ProviderDiscoveryCategory = "trending" | "popular" | "upcoming" | "top_rated" | "now_playing" | "recommendations" | "similar";

export interface ProviderDiscoveryRequest {
	type: ProviderMediaType;
	category: ProviderDiscoveryCategory;
	/** 1-based page. Defaults to 1. */
	page?: number | undefined;
	/** Trending time window. Defaults to "week". */
	window?: "day" | "week" | undefined;
	/** Source title id required by `recommendations` / `similar`. */
	externalId?: string | undefined;
	/** Optional discover filter (provider-native genre id). */
	genreId?: string | undefined;
	/** Optional discover filter (release year). */
	year?: number | undefined;
	/** Optional ISO locale override for this request. */
	language?: string | undefined;
	/** Optional ISO region for release-date based feeds. */
	region?: string | undefined;
	/** Target a specific provider; ignored by provider implementations. */
	providerId?: string | undefined;
}

/** One page of a discovery feed, as returned by a metadata provider. */
export interface ProviderDiscoveryPage {
	items: ProviderSearchResult[];
	page: number;
	totalPages: number;
	totalResults: number;
}

/** Discovery page annotated with the provider that produced it. */
export interface ProviderDiscoveryResult extends ProviderDiscoveryPage {
	providerId: string;
}

export interface ProviderSearchRequest {
	type: ProviderMediaType;
	query: string;
	year?: number | undefined;
	/** Search a single provider instead of every enabled one. */
	providerId?: string | undefined;
}

/** Search results produced by one provider. */
export interface ProviderSearchResponse {
	providerId: string;
	results: ProviderSearchResult[];
}

/** Library availability of a title known to a metadata provider. */
export interface MetadataAvailability {
	externalId: string;
	metadataId: string;
	title: string;
	type: ProviderMediaType;
	/** True when the title has at least one playable media file. */
	hasFiles: boolean;
	fileCount: number;
}

export interface ProviderMetadataResult {
	externalId: string;
	title: string;
	originalTitle?: string | undefined;
	overview?: string | undefined;
	tagline?: string | undefined;
	releaseDate: string;
	status?: string | undefined;
	budget?: number | undefined;
	revenue?: number | undefined;
	popularity?: number | undefined;
	productionCompanies?: ProviderResultProductionCompany[] | undefined;
	genres?: ProviderResultGenre[] | undefined;
	/** Multiple external ratings; when absent the server derives one from `voteAverage`/`voteCount`. */
	ratings?: ProviderRating[] | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
	posterPath?: string | undefined;
	backdropPath?: string | undefined;
	logoPath?: string | undefined;
	cast?: ProviderResultCast[] | undefined;
	crew?: ProviderResultCrew[] | undefined;
	keywords?: ProviderResultKeyword[] | undefined;
	collection?: ProviderResultCollection[] | undefined;
	seasons?: ProviderSeasonResult[] | undefined;
	hasMissingTranslation?: boolean | undefined;
}

export interface ProviderSeasonResult {
	externalId: string;
	seasonNumber: string | number;
	/** Optional — when absent the frontend renders a localized "Season N" label. */
	name?: string | undefined;
	overview?: string | undefined;
	/** Declared episode count (TMDB details expose it without an episode list). */
	episodeCount?: number | undefined;
	airDate?: string | undefined;
	status?: string | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
	posterPath?: string | undefined;
	episodes?: ProviderEpisodeResult[] | undefined;
	hasMissingTranslation?: boolean | undefined;
}

export interface ProviderEpisodeResult {
	externalId: string;
	seasonNumber: string | number;
	episodeNumber: string | number;
	/** Absolute (anime-style) episode number, when the provider supplies one. */
	absoluteNumber?: string | number | undefined;
	/** Optional — when absent the frontend renders a localized "Episode N" label. */
	name?: string | undefined;
	overview?: string | undefined;
	airDate?: string | undefined;
	status?: string | undefined;
	voteAverage?: number | undefined;
	voteCount?: number | undefined;
	cast?: ProviderResultCast[] | undefined;
	thumbnailPath?: string | undefined;
	hasMissingTranslation?: boolean | undefined;
}

export interface ProviderPersonResult {
	externalId: string;
	name: string;
	biography?: string | undefined;
	birthday?: string | undefined;
	gender?: ProviderPersonGender | null | undefined;
	popularity?: number | undefined;
	profilePath?: string | undefined;
}

export interface MetadataProviderContext {
	logger: Logger;
	http: PluginFetch;
	config: Readonly<Record<string, unknown>>;
}

/**
 * Optional per-request hints the host derives from context (currently the
 * request language). Providers should prefer them over their own static
 * config; older plugins ignore the extra argument.
 */
export interface ProviderRequestHints {
	language?: string | undefined;
}

export interface MetadataProvider {
	readonly id: string;
	readonly name: string;
	readonly version: string;
	readonly supportedTypes?: CatalogMediaType[] | undefined;
	initialize(context: MetadataProviderContext): void | Promise<void>;
	dispose?(): void | Promise<void>;
	search(type: CatalogMediaType, query: string, year?: number, hints?: ProviderRequestHints): Promise<ProviderSearchResult[]>;
	getDetails(type: CatalogMediaType, externalId: string, hints?: ProviderRequestHints): Promise<ProviderMetadataResult | null>;
	getDetailsByExternalIds?(type: ProviderMediaType, identifiers: ExternalIdentifiers): Promise<ProviderMetadataResult | null>;
	getImages?(type: CatalogMediaType, externalId: string): Promise<ProviderImageResult[]>;
	getSeasonDetails(externalId: string, seasonNumber: number, hints?: ProviderRequestHints): Promise<ProviderSeasonResult | null>;
	getEpisodeDetails(
		externalId: string,
		seasonNumber: number,
		episodeNumber: number,
		hints?: ProviderRequestHints,
	): Promise<ProviderEpisodeResult | null>;
	getPersonDetails?(externalId: string, hints?: ProviderRequestHints): Promise<ProviderPersonResult | null>;
	/** Optional curated feeds (trending/popular/upcoming/recommendations…). */
	discover?(request: ProviderDiscoveryRequest): Promise<ProviderDiscoveryPage>;
	/** Optional genre catalogue used by discovery filtering. */
	getGenres?(type: ProviderMediaType): Promise<ProviderResultGenre[]>;
	test?(): Promise<boolean>;
}
