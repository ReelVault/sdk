import { AdminClient } from "../resources/admin";
import { AnnouncementClient } from "../resources/announcement";
import { AuthClient } from "../resources/auth";
import { CatalogClient } from "../resources/catalog";
import { CollectionsClient } from "../resources/collections";
import { CompaniesClient } from "../resources/companies";
import { DiscoverClient } from "../resources/discover";
import { DownloadsClient } from "../resources/downloads";
import { EpisodesClient } from "../resources/episodes";
import { EventsClient } from "../resources/events";
import { GenresClient } from "../resources/genres";
import { HealthClient } from "../resources/health";
import { ImagesClient } from "../resources/images";
import { KeywordsClient } from "../resources/keywords";
import { LibrariesClient } from "../resources/libraries";
import { MeClient } from "../resources/me";
import { MediaFileClient } from "../resources/media";
import { MetadataClient } from "../resources/metadata";
import { NotificationsClient } from "../resources/notifications";
import { PeopleClient } from "../resources/people";
import { PlaybackSessionsClient } from "../resources/playback-sessions";
import { PlaylistsClient } from "../resources/playlists";
import { PluginsClient } from "../resources/plugins";
import { ProfilesClient } from "../resources/profiles";
import { ProvidersClient } from "../resources/providers";
import { SearchClient } from "../resources/search";
import { SeasonsClient } from "../resources/seasons";
import { ServerClient } from "../resources/server";
import { SetupClient } from "../resources/setup";
import { SubtitlesClient } from "../resources/subtitles";
import type { BaseResource } from "./base-resource";
import { ReelVaultValidationError } from "./errors";
import { normalizeHeaders } from "./headers";
import { DEFAULT_REQUEST_TIMEOUT_MS, HttpClient, normalizeCount, normalizeTimeoutMs } from "./http-client";
import type { ClientConfig, ResourceConfig } from "./types";

export class ReelVaultClient {
	// Administration
	public readonly admin: AdminClient;

	// User & profile
	public readonly auth: AuthClient;
	public readonly setup: SetupClient;
	public readonly profiles: ProfilesClient;
	public readonly notifications: NotificationsClient;
	public readonly me: MeClient;

	// Libraries & files
	public readonly libraries: LibrariesClient;
	public readonly media: MediaFileClient;

	// Metadata
	public readonly metadata: MetadataClient;
	public readonly catalog: CatalogClient;
	public readonly collections: CollectionsClient;
	public readonly companies: CompaniesClient;
	public readonly genres: GenresClient;
	public readonly keywords: KeywordsClient;
	public readonly people: PeopleClient;
	public readonly images: ImagesClient;

	// Video content
	public readonly seasons: SeasonsClient;
	public readonly episodes: EpisodesClient;

	// Browse & playback
	public readonly discover: DiscoverClient;
	public readonly search: SearchClient;
	public readonly playbackSessions: PlaybackSessionsClient;
	public readonly playlists: PlaylistsClient;
	public readonly downloads: DownloadsClient;
	public readonly subtitles: SubtitlesClient;
	public readonly providers: ProvidersClient;
	public readonly plugins: PluginsClient;
	public readonly events: EventsClient;

	// Utilities
	public readonly health: HealthClient;
	public readonly server: ServerClient;
	public readonly announcement: AnnouncementClient;

	private readonly resourceConfig: ResourceConfig;
	private readonly http: HttpClient;

	constructor(config: ClientConfig | undefined) {
		if (!config?.baseUrl) {
			throw new ReelVaultValidationError([{ path: "baseUrl", message: "baseUrl is required", value: undefined }]);
		}

		this.resourceConfig = {
			baseUrl: config.baseUrl,
			fetcher: config.fetcher ?? fetch.bind(globalThis),
			defaultHeaders: normalizeHeaders(config.headers),
			accessToken: config.accessToken,
			onTokenExpired: config.onTokenExpired,
			requestInterceptors: config.requestInterceptors ?? [],
			responseInterceptors: config.responseInterceptors ?? [],
			enableRetry: config.enableRetry ?? true,
			// The shared numeric normalization (idempotent in `HttpClient` too),
			// applied here so the config every resource sees already carries the
			// bounded budgets both transports count down.
			maxRetries: normalizeCount(config.maxRetries, 3),
			timeout: normalizeTimeoutMs(config.timeout, DEFAULT_REQUEST_TIMEOUT_MS),
			credentials: config.credentials ?? "same-origin",
			maxTokenRefreshAttempts: normalizeCount(config.maxTokenRefreshAttempts, 1),
		};

		// One shared HttpClient = global GET dedup and a single token-refresh
		// mutex for every resource.
		this.http = new HttpClient(this.resourceConfig);

		this.auth = this.createResource(AuthClient);
		this.admin = this.createResource(AdminClient);
		this.setup = this.createResource(SetupClient);
		this.profiles = this.createResource(ProfilesClient);
		this.notifications = this.createResource(NotificationsClient);
		this.me = this.createResource(MeClient);

		this.libraries = this.createResource(LibrariesClient);
		this.media = this.createResource(MediaFileClient);

		this.metadata = this.createResource(MetadataClient);
		this.catalog = this.createResource(CatalogClient);
		this.collections = this.createResource(CollectionsClient);
		this.companies = this.createResource(CompaniesClient);
		this.genres = this.createResource(GenresClient);
		this.keywords = this.createResource(KeywordsClient);
		this.people = this.createResource(PeopleClient);
		this.images = this.createResource(ImagesClient);

		this.seasons = this.createResource(SeasonsClient);
		this.episodes = this.createResource(EpisodesClient);

		this.discover = this.createResource(DiscoverClient);
		this.search = this.createResource(SearchClient);
		this.playbackSessions = this.createResource(PlaybackSessionsClient);
		this.playlists = this.createResource(PlaylistsClient);
		this.downloads = this.createResource(DownloadsClient);
		this.subtitles = this.createResource(SubtitlesClient);
		this.providers = this.createResource(ProvidersClient);
		this.plugins = this.createResource(PluginsClient);
		this.events = this.createResource(EventsClient);

		this.health = this.createResource(HealthClient);
		this.server = this.createResource(ServerClient);
		this.announcement = this.createResource(AnnouncementClient);
	}

	setAccessToken(token: string | undefined): void {
		this.http.setAccessToken(token);
	}

	getAccessToken(): string | undefined {
		return this.http.getAccessToken();
	}

	/**
	 * Creates a resource instance with the current configuration.
	 * To add a resource: implement a class extending BaseResource, add a public
	 * field above and call `this.createResource(ResourceName)`.
	 */
	private createResource<T extends BaseResource>(Resource: new (config: ResourceConfig, http: HttpClient) => T): T {
		return new Resource(this.resourceConfig, this.http);
	}
}
