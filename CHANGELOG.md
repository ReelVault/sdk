# v1.7.0

### Features

- **The discover lists are core by default** - their rows carry the title core and add images, genres or state only when `include` asks for them.
- **The watched history is core by default** - `GET /me/watched-history` returns the history row and adds its metadata, episode, season or backdrop only when `include` asks for them.
- **The title progress is core by default** - `GET /me/playback-progress` returns the status and counts and adds the per-file or per-episode progress only when `include` asks for them.
- **A profile is core by default** - `GET /me/profiles/:id` returns the profile row and adds each related part only when `include` asks for it.
- **A user is core by default** - `GET /admin/users/:id` returns the user row and adds its profiles only when `include` asks for them.
- **A plugin is core by default** - `GET /plugins/:id` returns the plugin row and adds each related part only when `include` asks for it.
- **A library is core by default** - `GET /libraries/:id` returns the library row and adds its actions, scan, health or paths only when `include` asks for them.
- **The library list is core by default** - `GET /libraries` returns each library row and adds its actions, scan, health or paths only when `include` asks for them.
- **The admin and stream deep entries expose their whole group** - `@reelvault/sdk/common/admin` and `@reelvault/sdk/common/stream` re-export every schema of the modules they aggregate, matching the main `common` entry.
- **Worker status and marker types are named** - `WorkerJobState`, `WorkerStatusFilter` and `MediaMarkerSource` are exported instead of repeating their literal unions in client signatures.
- **The streaming session type leaves the SDK** - `StreamingSession` describes the server's in-memory FFmpeg session, so the SDK no longer exports it and its types no longer depend on Bun's subprocess type.
- **The library scan and health reads are includes** - the global scan-progress and health routes are gone; `GET /libraries?include=scan,health` and `GET /libraries/:id?include=health` answer the same data, and the old paths stay served for 1.6 clients.
- **A playback session is core by default** - `GET /playback-sessions/:id` returns the session row and adds its transcode progress or diagnostics only when `include` asks for them.
- **Playback commands are a session action** - `POST /playback-sessions/:id/commands` replaces `/events/playback-sessions/:id/command`, and the old path stays served for 1.6 clients.
- **Announcement writes are one upsert** - `PUT /admin/announcement` creates or patches the banner, replacing `POST`, and the old path stays served for 1.6 clients.
- **A media file is core by default** - `GET /media-files/:id` and each `GET /media-files` row return the file row and add its streams, artifacts, chapters, state or actions only when `include` asks for them.
- **A full media refresh is one bulk call** - `POST /media-files/bulk-refresh` takes `{ ids }` or `{ all: true }`, replacing `POST /media-files/refresh`, and the old path stays served for 1.6 clients.
- **A collection is core by default** - `GET /collections/:id` returns the collection row and adds each related part only when `include` asks for it.
- **A season is core by default** - `GET /seasons/:id` returns the season row and adds each related part only when `include` asks for it.
- **A title is core by default** - `GET /metadata/:id` returns the core row and each relation only when its `include` value asks for it, from watch state and actions to images, genres, companies, keywords, cast, collection, seasons, media files, similar titles and external ids.
- **The title list is core by default** - `GET /metadata` returns the core row and adds images, genres, state or actions only when `include` asks for them.
- **An episode is core by default** - `GET /episodes/:id` returns the episode row and adds its media files, watch state or actions only when `include` asks for them.
- **A person is core by default** - `GET /people/:id` returns the person row and adds the image only when `include` asks for it.
- **The people list is core by default** - `GET /people` returns each person row and adds the image only when `include` asks for it.
- **Metadata images include logos** - `MetadataImageType` covers poster, backdrop and logo for image options, selection and `metadata.uploadImage`.
- **A title refresh is one queued action** - `POST /metadata/:id/refresh` takes `scope: all | images` and answers the queued operation, replacing the image-only and admin refresh routes.
- **Media-file stream counts are declared by id** - `MediaFileByIdResponse` carries `audioStreamCount` and `subtitleCount` when the projection asks for them.
- **Library list rows declare the projected relations** - `LibraryListItem` carries `mediaFiles`, the counters, `providerPriorities` and `scanTimeoutMinutes` when `fields` names them.
- **Title cards declare their new-content call-outs** - `MetadataSimilarItem` and the by-id response carry `newContent` and `latestMediaCreatedAt`.
- **The discover include schema names rating** - `DiscoverListQuery` accepts `rating`, as the derived `DiscoverListInclude` type already did.
- **My playback sessions take an include** - `listMine({ include: ["display"] })` asks for the title display fields.
- **Top-10 accepts ratings too** - the `Top10Query` include adds `rating`.
- **The library list stops promising provider priorities** - `LibraryListItem` drops `providerPriorities`, which only the detail read loads.
- **A library answers its sort order** - `LibrarySchema` carries `sortOrder`, the position the libraries are listed in.
- **A title answers its runtime** - `MetadataSchema` carries `runtimeSeconds`, the denormalized runtime the filters and sorting already use.
- **The include unions name every accepted value** - `EpisodeInclude` adds `images`, and `CollectionInclude` adds `providers` and `metadataCount`.
- **A collection detail can carry its providers and member count** - `include=providers` and `include=metadataCount` add them to `GET /collections/:id`.
- **The playback view's episode carries its media files** - the `episode` section answers `EpisodeWithRelations`, so alternate files are visible.
- **A session's display fields ride an include** - `MyPlaybackSessionsListItem` adds the title id, release date, bit rate and episode fields only with `include=display`.
- **The metadata list can carry ratings** - `include=rating` adds each row's provider rating, off by default.
- **Episodes declare their artwork** - `EpisodeByIdResponse` carries `images` under `include=images`.
- **A download job carries its pin** - `DownloadJob` declares `pinned`, so the by-id read no longer drops it; the list still answers it only with `include=display`.
- **More title relations ride on include** - `GET /metadata/:id` can add `crew`, `rating` and the raw `collections` list, each only when its `include` name is asked for.
- **The download plan has its own read** - `DownloadPlanQuery` describes `GET /me/downloads/plan`, the dry-run next-episodes plan of a series.
- **Artwork is set per kind** - `PUT /metadata/:id/images/:kind` selects a candidate (JSON) or uploads a file (multipart), replacing the select and upload routes, and `getImageCandidates` reads `GET /metadata/:id/image-candidates`.
- **Provider subtitle downloads name their provider in the body** - `SubtitleProviderDownloadRequest` carries `providerId` and `resultId`, and the upload and download share `POST /subtitles`.
- **Media-file preferences carry the track selection** - `MediaFilePreferences` adds the read-only `audioLanguage` and `subtitleLanguage`, and `getStreamPrefs` reads them from `GET /me/media-files/:id/preferences`.
- **A backup upload is one backups call** - `POST /admin/database/backups` takes the multipart `file`, replacing `/admin/database/backups/upload`, and `uploadDatabaseBackup` posts there.
- **The provider list is one read** - `GET /providers` carries each provider's priority and enabled flag, replacing `GET /providers/configurations`, and `ProvidersClient.list()` returns the configuration rows.
- **A catalog refresh takes a scope** - `POST /people/:id/refresh` and `POST /episodes/:id/refresh` take `{ scope: all | images }`, and `refreshImage` sends `scope: images`.
- **Playback sessions can ask for SDR and switch in-session** - `CreatePlaybackSession` carries `forceSdr`, and `SwitchPlaybackSessionBody`/`SwitchPlaybackSessionResponse` describe the live switch, including the string `hdrStatus`, queue, segment modes and playlist URL.
- **Library scans and worker operations report phases and counters** - scan progress and worker operations carry the scan phase plus total, analyzed, changed, skipped and failed file counts, and failed worker jobs carry typed `failure` details.
- **Playback diagnostics and video streams carry color range** - diagnostics carry the source `colorRange` and the session `hdrStatus`, `audioFilters` and `audioFilterReason`, video streams carry `colorRange`, and smart-play responses carry `specialsCount`.
- **Company titles and database backups carry their extra fields** - `companies.getMetadata` returns titles with their new-content fields, and database backup list, create and upload return `manifestStatus`.
- **Pre-major checklist details and title history are fully typed** - each checklist item's `details` has its own shape, and title-history entries always carry `completed`, `season` and `episode`.
- **Transcode progress arrives over the socket** - `playback:transcode:progress` carries the same payload as the REST read, so the player stops polling.
- **Plugin sign-in can run redirect and device flows** - `auth.beginPluginAuth(providerId, body)` and `auth.completePluginAuth(providerId, body)` start and finish those flows, and `auth.getPluginProviders()` now carries each provider's advertised methods. `PluginLoginBody`, `PluginAuthBeginRequest`, `PluginAuthBeginChallenge` and `PluginAuthCompleteRequest` describe the bodies and challenges.
- **`metadata.create` reaches the client** - `metadata.create(body)` creates a title (admin only) and returns the created title with its relations.
- **A library scan reports from start to finish** - `library:scan:started` and `library:scan:progress` join the completion event, so the libraries page updates instead of polling.
- **Operations and failed jobs report over the socket** - `worker:operation:created` and `worker:job:failed` let the admin pages update instead of polling.
- **Downloads report over the socket** - `download:progress` and `download:updated` carry the job id, whole percent and state, so a client stops polling the list.
- **The downloads list is core by default** - `GET /me/downloads` returns the job row and adds its pin and display fields only when `include=display` asks for them.
- **The downloads list projects its rows** - `GET /me/downloads` accepts `fields`, so a client asks for just the columns it shows; without it the page is unchanged.
- **One download job projects its fields** - `GET /me/downloads/:jobId` accepts `fields`, so a client asks for just the job columns it shows; without it the job is unchanged.
- **The title playback progress projects its fields** - `GET /me/playback-progress` accepts `fields`, so a client asks for just the progress keys it shows; without it the aggregate is unchanged.
- **Notification types are one read** - `notifications.getTypes` returns the distinct types of the caller's notifications instead of paging the list.
- **The watchlist reports its per-type totals** - `GET /me/watchlist` carries `counts` with the movie and show totals of the filtered list.
- **A playback session reports its media duration** - `PlaybackSessionSummary` carries nullable `durationSeconds` next to the position.
- **The playback view is sectioned** - only the file, its title and the effective preferences are returned by default, and each other part (markers, subtitles, chapters, segments, progress, next episode, actions) is requested with `include`.
- **Filter options can be read by group** - `GET /metadata/filter-options` accepts `groups` and returns only the requested blocks.
- **The client no longer caches GET responses** — `enableCache`, `cacheTtlMs`, `skipCache` and `clearCache()` are removed; concurrent identical GETs are still deduplicated.
- **A 304 is a typed answer** - a conditional GET that is not modified rejects with `NotModifiedError` carrying the ETag instead of a parse error, and the SDK keeps no response cache.
- **Discover and similar lists carry the caller's state** - the discover lists and `metadata.getSimilar` accept `include=state`, Top10 accepts `fields` and `imageTypes`, and each row can carry the profile's watchlist flag, watch status and progress percent.
- **The details-view call is gone from the client** — `metadata.getDetailsView` is removed; a screen requests the resources it needs instead.
- **Curation findings use the shared paging bounds** — `page` and `limit` of the findings query are validated like every other list (`page` up to 100,000, `limit` 1–500) instead of accepting any integer.
- **`metadata.getAll` accepts `imageTypes`** — a comma-separated list of image kinds keeps only those kinds in each title's `images`.
- **Playlist items can carry their title cards** — `playlists.listItems` accepts `include` and `fields`, and `PlaylistItem` has an optional `metadata` card.
- **A title carries the caller's state** — `metadata.getById` accepts `include=state` and its result can carry the profile's watchlist flag, watch status and progress percent.
- **A rating can carry its title card** - `me.getRatings` accepts `include=metadata` and types the embedded card, projected by `fields`.

- **Catalog list calls take a cursor** — `genres`, `keywords`, `companies`, `collections`, `people`, `seasons` and `episodes` accept `cursor` next to `page` and read the `nextCursor` of each page.
- **Filter options moved and statuses folded in** — `GET /metadata/filter-options` replaces `GET /catalog/filter-options`, and `GET /metadata/statuses` is gone: the distinct statuses are the `statuses` values of the filter options.
- **External searches live under `/lookup`** — `GET /lookup/metadata?type=&q=&year=&providerId=&externalId=` replaces `POST /providers/search`, and `GET /lookup/subtitles?mediaFileId=&language=` replaces `POST /subtitles/search` (`language` is one code or a comma-separated list).
- **Series progress and episode neighbors moved** — `GET /me/series/:metadataId/progress` replaces `GET /metadata/:id/progress`, and `GET /episodes/:episodeId/neighbors` replaces `GET /metadata/:id/episodes/:episodeId/neighbors`; the responses are unchanged.
- **Up-next is a series view of the caller** — `GET /me/series/:metadataId/up-next` replaces `GET /metadata/:id/up-next`; the response and the 3–5 `limit` window are unchanged.
- **Next Up choices are series preferences** — `PATCH /me/series/:metadataId/preferences` takes `nextUp.rejected` and `nextUp.rewatch`, and the response carries both flags. `PUT`/`DELETE /me/next-up/rejections/:id` and `/rewatch/:id` are gone; `GET`/`PUT /me/next-up/rules` stay.
- **A viewing is removed by its own id** — `DELETE /me/watched-history/:historyId` replaces `DELETE /metadata/:id/history/:historyId`, and `GET /me/watched-history/:metadataId/watched` is gone. Use `GET /me/watched-history?metadataId=` to check a title.
- **Series and media-file preferences are resources** — `GET`/`PATCH /me/series/:metadataId/preferences` (specials policy, episode order, subtitle delay) and `GET`/`PATCH /me/media-files/:mediaFileId/preferences` (subtitle delay; `null` removes the file override) replace `/me/series-preferences/*` and `/me/media-files/:id/subtitle-delay`. Both return the stored state.
- **Account security methods moved to `client.me`** — `listSessions`, `revokeSession`, `revokeOtherSessions`, `changePassword`, `getTwoFactor`, `startTwoFactor`, `confirmTwoFactor`, `disableTwoFactor` and `regenerateBackupCodes` replace the matching `client.auth` methods. `client.auth.verifyTwoFactor({ method, code })` replaces `verifyTotp` and `verifyBackupCode`, and `TwoFactorStatus`, `TwoFactorVerifyRequest`, `TwoFactorConfirmRequest`, `TwoFactorEnrollment` and `TwoFactorBackupCodes` replace `TwoFactorBackupCodesStatus`.
- **Every named schema has a `$id` and an exported type** — all contract schemas in `common` carry a `$id`, the nested objects that used to be anonymous are exported as their own schemas and types, and the previously private schemas are exported.
- **Server state, setup and announcement clients** — `client.server.get({ include })`, `client.server.capabilities()`, `client.setup.get()`, `client.announcement.get()` (`null` when none is published), `client.me.getPermissions()` and `client.me.getNavigation()` replace `client.bootstrap.get()`, `client.capabilities.get()` and `client.setup.getStatus()`. The `BootstrapResponse*` and `SetupStatus` types are replaced by `ServerInfo`, `SetupState`, `SetupNext`, `MePermissions` and `MeNavigation`.
- **Profile client follows `/me/profiles`** — `client.profiles` reads and writes `/me/profiles`, `switch` calls `PATCH /me/sessions/current`, and profiles are typed `ProfileWithPin`. `getPinStatus` and `ProfilePinStatus` are replaced by the `hasPin` field.
- **Title state client calls the regular routes** — `pinContinueWatching`, `unpinContinueWatching`, `getInsights`, `getWrapped` and the history export use the new `/me` routes with the same method names.
- **One rating method** — `client.me.rate(metadataId, body)` replaces `rate(body)` and `updateRating`.
- **The precise user rating is gone** — `ratingValue` is removed from the rating contract and views, and the 0–2 bucket (0 = disliked, 1 = liked, 2 = loved) is the only user rating.
- **Watchlist client follows the title routes** — `addToWatchlist` uses `PUT`, `bulkAddToWatchlist` and `bulkRemoveFromWatchlist` replace `bulkUpdateWatchlist`, and `toggleWatchlist` is removed.
- **Playlist client follows `/me/playlists`** — `client.playlists` calls the `/me/playlists` routes and `get(playlistId)` reads one playlist.
- **Notification client follows `/me/notifications`** — `getAll` is removed (use `getPage`), `getUnreadCount` reads the total of an unread page, and push devices use `/me/push-devices`.
- **Download client follows `/me/downloads`** — `client.downloads` calls the `/me/downloads` routes, `getStatus` still answers `null` for a missing job, and `DownloadPlanQuery` replaces `SmartDownloadLimitQuery`.
- **Calendar and popular clients follow the new routes** — `client.discover.getUpcoming` calls `GET /calendar` and `getTop10` calls `GET /discover/popular`.
- **Library client follows the regular routes** — `scanAll`, `cancelScans`, `uploadImage` and `getSidecarAssets` call the new library routes.
- **Media, playback and subtitle clients follow the new names** — `media.scan` calls `/verify`, `playbackSessions.createCastUrl` calls `/cast-links`, and the subtitle provider methods call `/subtitle-providers`.
- **Admin client follows the regular routes** — `setUserPassword` uses `PUT`, the audit options use `/admin/audit/facets`, and the trickplay report is read from `/admin/operations/:operationId/report`.
- **The full admin user read is the user with profiles** - `admin.getUserFull` is removed and `admin.getUser(id, { include: ["profiles"] })` replaces it; 1.6 clients keep the old path through the server compatibility layer.
- **Admin client follows the jobs and operations routes** — job and operation methods call `/admin/jobs` and `/admin/operations`, and the bulk cancels call `bulk-cancel`.
- **`admin.runWorkerCategory` calls `POST /admin/workers/bulk-run`.**
- **`admin.updateWorker(workerId, { enabled?, triggers? })` replaces `updateWorkerTriggers` and `setWorkerScheduleEnabled`** and returns the schedule state.
- **`admin.purgeWorkerHistory` calls `POST /admin/jobs/bulk-delete`.**
- **Admin session methods call `/admin/sessions`** — `getUserSessions`, `revokeUserSession` and `revokeUsersSessions`.
- **Admin client gains `listRegistrationInvites`, `createRegistrationInvite` and `revokeRegistrationInvite`; `previewProgressTransfer` sends `dryRun`.**
- **`playbackSessions.listMine` and `releaseMine` call `/me/playback-sessions`.**
- **`downloads.bulk` calls `bulk-cancel`, `bulk-retry` or `bulk-delete` by its action.**
- **`plugins.call`, `callRaw` and `dispatch` address plugin routes under `/ext/:pluginId/*`.**
- **Admin client follows the `/admin/system`, `/admin/directories` and `/admin/backup-targets` routes**, and `purgeImageCache` sends `dryRun` as a query.
- **Maintenance previews and applies share one route** — `previewSettingsImport`, `previewSettingsReset`, `previewDatabaseRestore`, `previewUpdateInstall`, `previewUpdateRollback` and `previewInstallAll` send `dryRun: true`, and the matching apply methods send `dryRun: false`. `getUpdateStatus` calls `GET /admin/update`.
- **Log file calls follow `/admin/log-files`** — `getLogFiles`, `downloadLog`, `deleteLogFile`, `getLogsBundle` and `cleanupLogs` (now a `POST` with `olderThanDays`).
- **Sidecar calls follow the bulk and `dryRun` routes** — `deleteOrphanSidecars`, `moveOrphanSidecars`, `previewSidecarRebuild` and `saveSidecars` use `bulk-delete`, `bulk-move` and the single `rebuild` route.
- **Trickplay, curation and admin download calls follow the new resource and bulk routes** — the method names do not change.
- **Plugin admin calls follow the new routes** — `enablePlugin`, `disablePlugin`, `setPluginPinned` and `setPluginCsp` send one `PATCH` (`UpdatePluginBody`), and the repository, catalog, grant, call-stats and upload methods use the new paths.
- **`getDashboard` and `getDashboardView` are removed** — read stats, libraries, operations, audit, logs and update status directly. `downloadDatabaseBackup` and `getMaintenanceStatus` follow the new paths.
- **Season and smart download calls share `POST /me/downloads/bulk-create`** — `queueSeason`, `queueSmart` and `getSmartPlan` keep their names; the request schemas carry `scope`, and `DownloadPlanQuery` is removed.
- **Merge and split previews send `dryRun: true`** to the merge and split routes (`MetadataMergeBody` and `MetadataSplitBody` gain `dryRun`).
- **Playback progress and watch-state calls use the new routes** — `WatchStateBulk` is now a type; the request schema is `WatchStateBulkIds`.
- **Every client method returns a named type** — results that were anonymous objects (`{ success: boolean }`, worker and curation results, the watchlist and watched checks, and others) are now exported schemas and types such as `SuccessResponse`, `CancelAllResponse`, `LogCleanupResult` and `WatchedState`.
- **Watch state on the title list** — `metadata.getAll({ include: "state" })` returns `MetadataState` per row; `me.getWatchlistStatuses`, `me.getWatchStatuses` and their response schemas are removed.
- **One search route** — `metadata.searchGlobal` and the `GlobalSearchResponse` schemas are removed; use `search.get`.
- **Deletes resolve with nothing** — the client methods for those deletes return `Promise<void>` instead of `SuccessResponse`.
- **Those writes resolve with nothing** — the matching client methods return `Promise<void>`.
- **Those deletes resolve with nothing** — the matching client methods return `Promise<void>`.
- **Notification webhook client** — `admin.getNotificationWebhook()` and `admin.updateNotificationWebhook(body)` read and change the core webhook routing, with the `NotificationWebhook` and `UpdateNotificationWebhookBody` schemas.
- **Title history under `/me`** — `metadata.getHistory` and `metadata.addHistory` became `me.getTitleHistory` and `me.addTitleViewing`.
- **Discover lists** — `discover.getDiscoverView` is replaced by `discover.listRecommendations`, `listTrending` and `listRecentlyAdded`.
- **The client entry point is trimmed** — the sub-client classes, `canRetry`, `RetryDecision`, `ResourceConfig`, the deprecated `PluginAuthProvider` login alias and the unused common-type re-exports are no longer exported from `@reelvault/sdk/client` (import the canonical shapes from `@reelvault/sdk/common` instead), and `BaseResource.setAccessToken()` is removed in favour of `ReelVaultClient.setAccessToken()`.
- **The root, plugin and testing entry points are trimmed** — `ReelVaultClient` and `ReelVaultValidationError` are exported from `@reelvault/sdk/client` only, `isValidServiceId` and `parseServiceVersion` are no longer exported from `@reelvault/sdk/plugin`, and `createTestLogger` is no longer exported from `@reelvault/sdk/testing`.
- **Include values are typed** - the client types for ratings, playlist items and the discover lists name exactly the `include` values their routes accept.
- **Catalog and admin writes call the current routes** — profile policies, provider configurations, collection updates, the all-markers list and import/export, provider linking, and metadata merge and split call the resource routes instead of the removed `/admin/...` paths. Method names and results are unchanged; servers before 1.7 no longer answer these calls.
- **Test-host rooms enforce the production limits** — the in-memory host now bounds rooms per plugin, members per room, message size and send rate, expires rooms idle for twelve hours, and answers the production error codes. Tests can inject a clock through the host's `now` option.
- **Test-host routes need an explicit user** — `callRoute` no longer invents a signed-in user for non-public routes, refuses a route registration that conflicts with an existing one, and strips the caller's `Authorization`, `Cookie` and `X-Api-Key` headers before the handler runs.
- **`metadata.merge` sends the current merge body** — it posts `{ sourceIds: [source] }` to the merge route and returns `MetadataMergeResult` (use `admin.mergeMetadata` for several); the unused `MergeMetadataResponse` schema and type are removed.
- **Realtime sockets are compact** — `events.getWebSocketUrl()` always negotiates `?compact=1`, the `compact` option is gone, and `RealtimeEnvelope` no longer declares the legacy `payload` / `occurredAt` aliases; read `data` / `timestamp`.
- **Plugin event payloads are deeply frozen** — handlers receive a cloned, deep-frozen payload, so one handler cannot mutate what another sees, and the publisher's own object is never frozen as a side effect.
- **Test-host notifications follow the production rules** — `beforeNotificationCreate` hooks run and what they return (or mute with `skip`) is what gets captured, reserved types refuse with `plugin.notification_type_reserved`, a hook may not change the recipient or type, and stored notifications count against a daily quota (the `notificationsPerDay` host option, default 100) that refuses with `plugin.notifications.rate_limited`.
- **Test-host outbound HTTP is programmable** — `host.http.fetch` records every call on `httpRequests` (url, method, headers, body) and answers from the `httpFetchResponders` host option; a call no responder answers rejects with `plugin.test_host_unsupported` instead of inventing an empty 200.
- **Test-host operations run their handlers** — `before`/`around`/`after` registrations are kept and the `runOperation(id, input, execute)` driver runs them around a core call with the production bus's freezing, rejection (`plugin.operation_rejected`) and failure-isolation rules; a phase an operation does not expose refuses with `plugin.operation_phase_unsupported`.
- **Test-host history pages like production** — `history.read` is newest-first with the default 100 and 1–5000 clamp on `limit`, a negative `offset` reads as the start, and an invalid `since` refuses with `plugin.history.invalid_since`.
- **Test-host profile policies validate rules and show defaults** — `defineRule` refuses a default that does not match its type and a duplicate key, cuts label/description to 120/500 characters, and `getForProfile` merges rule defaults under the seeded per-profile values. A default the production validators refuse — a non-finite or out-of-range number, a string over 200 characters, an enum default outside its options, or a string-array item blank, over 200 characters or past 500 items — refuses with `plugin.profile_policy_rule_invalid_default` too, and the rule's options are copied at registration.
- **Test-host storage follows the injected clock and byte quota** — blob expiry and `createdAt` use the host's `now` clock, returned blob metadata is a copy, and the `storageQuotaBytes` host option bounds key-value and blob bytes together like the manifest's `storageBytes`, refusing with `plugin.storage_quota_exceeded`.
- **Test-host providers and ffmpeg run the registered code** — `providers.register` initializes each provider with the host logger, the programmable `http.fetch` and an empty config, and `search`/`getDetails`/`getSeasonDetails`/`resolveDetails`/`discover`/`getGenres` dispatch to the registered providers (a failing provider is logged and skipped); with none registered they answer empty/`null` instead of inventing results. Subtitle providers initialize at registration like metadata providers, a provider whose initialization fails registers nothing (and is never searched uninitialized), a provider with no hits contributes no empty search group, and `resolveDetails` takes the first hit whose details load, a documented simplification of production's cross-provider ranking. `ffmpeg.extractFrame`/`extractSprite` validate the request like production (`plugin.ffmpeg.invalid_request`) and answer the seeded `setFfmpegFrameResult`/`setFfmpegSpriteResult` results instead of a one-byte stub.
- **Test-host hooks refuse forbidden candidate changes and keep their logs** — a `before*` hook result that changes a field outside its production mutable list rejects with `plugin.hook_candidate_invalid`, and every `host.logger` call is recorded on `host.logs` (`level`, `message`, `error`, `meta`) so an isolated hook failure can be asserted.
- **Manifest contribution types name their values** — operation ids, route methods and event names in `contributes` are the closed SDK unions, so a typo fails compilation instead of install, and the `search`/`discovery` provider kinds are documented as consent metadata the server does not reconcile.
- **Test-host registrations refuse duplicates and over-limit batches** — a provider, subtitle provider or analyzer whose id is already registered refuses with `plugin.entity_duplicate`, a duplicate job name with `plugin.job_duplicate` (an empty one with `plugin.job_name_required`), a scheduled task without id or name with `plugin.scheduled_task_invalid`, and the registration past the production caps — 128 providers, subtitle providers and analyzers, 32 jobs and scheduled tasks, 64 routes — with `plugin.registration_limit.*`.

### Fixes

- **Ids with reserved characters reach the right route** - every path parameter is encoded as one segment, so a title, library, session or plugin id containing `/`, `?` or `#` no longer points at a different endpoint.
- **Missing playback and download ids** — an empty id in a `playbackSessions` or `downloads` call now rejects with `ReelVaultValidationError` instead of a plain `Error`, like every other client path.
- **Marker ranges belong to the server** — `media.setMarkers` sends the markers as given; a marker whose end is not after its start is answered by the server instead of rejected by the client.
- **A request's own authorization wins** — an `Authorization` header set for one request beats the configured access token regardless of letter case, header spellings that differ only in case are merged into one, and a request carrying its own authorization — per-request, as a default or from a request interceptor — is not token-refreshed after a 401.
- **Quick connect links refuse bad codes as validation errors** — `buildQuickConnectUrl` throws `ReelVaultValidationError` instead of `RangeError` when the code is not complete.
- **Trickplay previews are removed and queued from the media file** — `admin.deleteTrickplay` and `admin.generateTrickplay` call the media-file trickplay routes, so deleting or generating one file's previews works instead of answering 404.
- **Webhook verification refuses a zero-sized replay cache** — `createWebhookVerifier` rejects `maxCachedNonces: 0` instead of accepting deliveries with no replay memory, retries a failed signing-key import on the next verify, and answers `key_unavailable` instead of throwing when the key cannot be imported or used.
- **A server's `Retry-After` is honored in full** - a wait the server asks for is no longer cut to 30 seconds; it is capped only at 300 seconds, the largest value the server can send.
- **Query values serialize explicitly** - dates go out as ISO strings and arrays repeat their key, while a nested object or array value now refuses with `ReelVaultValidationError` instead of being sent as `[object Object]`; a base url with several trailing slashes collapses into one.
- **A request timeout covers the response body** - a body that stalls after the headers now fails with `TimeoutError` at the deadline (an aborted call rejects with the caller's reason) instead of hanging the request; raw streaming requests still bound only up to the headers. A failed token refresh is attached as the `cause` of the 401, and the refresher receives the caller's abort signal when the request had one.
- **Binary and stream request bodies go out untouched** - an array-buffer view or a `ReadableStream` passed as a resource write body is sent as-is instead of being JSON-stringified into garbage.
- **Test-host jobs follow the production queue rules** - `jobs.enqueue` and `jobs.enqueueMany` refuse an unregistered job and data JSON cannot carry, store the serialized copy so later caller mutation is invisible to the handler, a hanging `runJob` aborts its signal at the timeout (the `jobTimeoutMs` host option, or the job's own `timeoutMs`) and rejects with `plugin.job_timeout`, and `updateProgress` refuses a percent outside 0-100.
- **A stream request body is never resent** - a `ReadableStream` body that meets a retryable failure or a token refresh now surfaces the original error instead of resending a consumed stream; byte and form bodies still retry as before.
- **An invalid date query value is a validation error** - `new Date(NaN)` in a query now rejects with `ReelVaultValidationError` carrying the parameter path instead of a bare `RangeError`, and no request is sent.
- **Plugin config descriptors carry their constraints and `required` is enforced** - string descriptors now include `minLength`/`maxLength` and the pattern as `{ source, flags }` plain data, a `required` field without a default refuses a missing or empty stored value instead of silently parsing to empty, and a pattern carrying the `g` flag parses the same value the same way on every call. The admin config schema carries the same `minLength`/`maxLength`/`pattern` fields to the form, and `parse(value, { lenient: true })` falls back to field defaults for non-conforming stored values at plugin load, while the default strict parse still refuses them when a form is saved.
- **A heartbeat without progress is accepted** - `playbackSessions.keepAlive(sessionId)` now sends an empty JSON body when no playback progress is piggy-backed, so the server no longer rejects a progress-less heartbeat as an invalid request.

### Performance

- **Lighter imports** → the bundled testing entry drops from 315,931 B to 94,471 B (220 → 56 modules) and stops pulling Elysia, while the client, plugin and testing declarations no longer reference the whole common barrel (44 → 0 files). Minified `Bun.build` probes against the previous commit; the other entries are unchanged, and unbundled plugin evaluation grows by 1.6 KB from the capability list moving to common.
- **Lighter schema imports** — bundling just the title metadata schema now takes 231,522 B instead of 302,756 B (61,271 B instead of 81,120 B gzipped). Bundling a single small schema on its own drops from roughly 273,000 B to roughly 202,000 B (about 74,800 B to about 55,000 B gzipped), with no change to the schemas themselves.
- **Smaller schema bundles** — bundling the title metadata schema now takes 126,885 B instead of 233,315 B (30,553 B instead of 61,670 B gzipped), and bundling a single small schema on its own drops from 201,796 B to 95,348 B (54,866 B to 23,830 B gzipped), with no change to the schemas themselves.

# v1.6.1

### Performance

- **Shared limits and value lists no longer pull in Elysia** — `MAX_PLAYLISTS_PER_PROFILE`, `MAX_PLAYLIST_ITEMS` and `METADATA_RESOLUTION_VALUES` live in modules that do not import `elysia`, are still exported from the same places, and the package declares `"sideEffects": false`. A browser app that reads one of these values no longer bundles Elysia and TypeBox: the web UI's build dropped a 264 KB (59 KB gzip) chunk, and its JavaScript shrank by 77 KB gzip across all chunks.

# v1.6.0

### Features

- **Person details hints** — `MetadataProvider.getPersonDetails(externalId, hints?)` takes the same optional `ProviderRequestHints` as the other provider reads. The argument is optional, so existing providers keep compiling.
- **Verified e-mail for auth providers** — `PluginAuthResult.emailVerified` says whether the provider verified `email`. The host links a provider identity to an existing local account by e-mail only when it is `true`.
- **Quick connect request** — `auth.getQuickConnectRequest(code)` sends `POST /auth/quick-connect/request` with the code in the body and returns `QuickConnectRequestResponse`. It carries an optional `initiator` (`QuickConnectInitiator`: `userAgent`, `address` and `initiatedAt`) that the authorizing user reads before approving. Responses without it stay valid.
- **Plugin hook points** — `host.hooks` gains `beforeUserRegister`, `beforeUserLogin` (read-only), `beforeUserCreate`, `beforeProfileCreate`, `beforeStreamInit`, `beforeSeek`, `beforeDownloadQueue`, `beforeNotificationCreate` (which can mute with `skip`), `beforeLibraryCreate` and `beforeSettingsUpdate`. Each hook receives a candidate type (`UserRegistrationCandidate`, `StreamInitCandidate`, `NotificationCreationCandidate` and so on) and says in its doc comment which fields it may change. Throwing through `rejectPluginHook` refuses the action. `PluginLoginMethod` and `PluginStreamMode` name the login methods and stream modes. Search and ranking stay on the existing plugin operations (`search.query`, `recommendations.rank`, `trending.rank`).
- **Plugin events for accounts, playback, downloads and libraries** — `PluginEventDataMap` gains small id-based payloads for `user.*`, `profile.*`, `playback.seeked`, `download.completed` and `download.failed`, `watchlist.changed`, `rating.changed`, `library.created` and `library.deleted`, `settings.updated`, and `media.file.reassigned` and `media.file.deleted`. `playback.completed` accepts an optional `metadataId`; `playback.paused` and `playback.resumed` keep their 1.4.0 shape. `PLUGIN_EVENT_NAMES` and the generated contract list the new names.
- **Wider access decisions** — `PluginAccessContext.action` accepts `download` and `read` as well as `play`, for the `download` and `subtitle` resources. Existing contexts stay valid.
- **Library icon** — `Library.icon` is `"lucide:<icon-name>"`, `"upload:<iso-timestamp>"` or null for the type's default icon. `CreateLibrary` and `UpdateLibrary` accept an optional `icon`. `libraries.uploadLibraryIcon(id, file)` uploads an icon with PUT, `libraries.deleteLibraryIcon(id)` removes it, and `libraries.libraryIconUrl(id, version?)` builds the image URL, with the icon value as a cache-busting `v` parameter.
- **Setup screen addresses** — `SetupStatus` gains optional `lanAddresses` (the server's LAN URLs with its port) and `discoveryEnabled`, and the bootstrap `setup` block carries the same two fields. They are sent only while setup is required and no public URL is set, so the first-run screen can show where to connect from other devices. Responses without them stay valid.
- **Smaller discovery reply** — `ServerDiscoveryReplySchema` requires only `id` and `address`; `name`, `version` and `apiContractVersion` are optional for older servers that still send them. A client that lists discovered servers needs only the address to reach one.
- **Complete entry-point exports** — every name a public signature references is now exported by its entry point: `ProviderImageType` and `PluginEventPayload` from `plugin`, `HeadersInput`, `QueryParams`, `RequestInterceptor`, `ResponseInterceptor`, `RetryDecision`, `ValidationFieldError`, `BaseResource`, `HttpClient`, `HttpRequestSpec`, `canRetry`, `isRetryableError` and `isRetryableStatus` from `client`, `EntitySchema` and `ClampedInteger` from `common`, and the `code` builder from `ui`. Every module under an entry point is also importable directly, such as `@reelvault/sdk/common/discovery`.

### Fixes

- **Enum filter types** — `EnumFilterSchema` types its union from the literal values, so its static type is just the union of those literals. It had been `TUnion<TSchema[]> & TSchema & …`, which caused TS2589 (excessively deep type) in consumers such as `SearchResultTypeSchema`.
- **Library type in media files** — the media file's embedded `library.type` accepts `local_videos`, as the library schema does. Both use `LibraryTypeSchema`, now defined in `common/library-type.ts` and still exported from `library.types`.

### Performance

- **Cheaper request setup** — the dedup/cache key is built only when a request can actually use the cache or the in-flight deduper, so writes, uploads and caller-aborted reads skip sorting and serializing their headers. Method checks use constant-time set lookups: `isReadMethod` runs 448M ops/s instead of 238M and `hasHeader` 22.1M instead of 19.4M (Bun 1.4.5, 1M iterations each).
- **Faster cache reads** — a cached response is cloned with a plain-object clone instead of `structuredClone`, falling back to `structuredClone` for non-JSON payloads (dates, blobs, cycles). On a 50-title page `TtlCache.get` runs 84k ops/s instead of 20k (4.2×, Bun 1.4.5), and a CPU profile of 100k requests dropped `structuredClone` from 23% of samples to none.
- **Cheaper URL building** — requests build their URL by string concatenation and serialize the query with `URLSearchParams`, instead of parsing and re-serializing a `URL` on every call. A request without a query runs 247M ops/s instead of 11M (22×) and a filtered query 1.65M instead of 1.35M (1.2×) on Bun 1.4.5; the query encoding is unchanged.
- **Bounded cache memory** — the response cache was capped at 500 entries, so 500 large catalog pages could pin hundreds of MB. Entries are now also capped by estimated payload bytes (32 MiB, evicting the least recently used first). With 500 × 200 kB entries it retains 163 entries (31.8 MB) instead of all 500 (100 MB), and the forced-GC heap is 32.1 MB instead of 81.1 MB (Bun 1.4.5). Small payloads keep the previous 500-entry behavior.

# v1.5.0

### Features

- **Library order** — `libraries.reorder(libraryIds)` sets the order libraries are listed in. It takes every library id exactly once, in the new order.

- **Cast flags and stream links** — `ServerCapabilities` gains optional `cast` and `discovery` flags, where a missing flag means off so older servers stay valid. `playbackSessions.createCastUrl(sessionId)` returns a `CastUrlResponse`, a stream link a cast receiver can open until `expiresAt`; `getCastPlaylistUrl` and `getCastSegmentUrl` build the receiver's manifest and segment URLs from it.
- **LAN discovery contract** — `ServerDiscoveryReplySchema` describes a server's answer to a discovery probe, with its name, id, address and versions. `SERVER_DISCOVERY_PROBE` is the text a client sends, and `SERVER_DISCOVERY_DEFAULT_PORT` is the default port.
- **Push devices** — `notifications.registerDevice()` registers a phone's Expo push token, `listDevices()` lists the registered devices and `unregisterDevice(id)` removes one. `PushDeviceSchema`, `RegisterPushDeviceRequest` and `PushDeviceRegistration` describe the payloads.
- **Playlists** — the `playlists` client lists, creates, renames and deletes playlists, adds, removes and reorders their items, and reads a playlist's items with the count the profile's policy hides. `MAX_PLAYLISTS_PER_PROFILE` (100) and `MAX_PLAYLIST_ITEMS` (500) give the limits.
- **Update compatibility** — `AdminUpdateStatus.contractCompatibility` reports whether the server and the web UI agree on the API contract: `matching`, `server_newer`, `web_newer` or `updating`.
- **One install for the server and the web UI** — `admin.previewInstallAll()` and `admin.installAll()` plan and start one install of both components under a single confirmation, with the `update-install-all` maintenance action.
- **Quick connect links** — `formatQuickConnectCode`, `isCompleteQuickConnectCode`, `buildQuickConnectUrl` and `parseQuickConnectPayload` build and read the codes a TV shows and a phone scans. `QUICK_CONNECT_CODE_LENGTH` is the code length, 8. `parseQuickConnectPayload(text, kind?)` applies the app's rules: a bare code is read only as the `kind` the caller passes, and a link must be an http or https address on `/quick-connect` with one code and at most one server origin.
- **Quick connect initiate link** — the initiate reply may carry an optional `url` that encodes the code for a QR scan.

# v1.4.0

### Features

- **Library images** — `Library.imageId` identifies an optional library image, `libraries.uploadImage(id, file)` replaces it and `libraries.removeImage(id)` clears it. `LibraryImageResponseSchema` / `LibraryImageResponse` describe the upload reply.
- **Plugin contribution view** — `admin.getPluginContributions(id)` returns `PluginContributionsView`, comparing the manifest's declared routes, events, jobs, operations, providers and services with what the plugin registered at runtime, plus hooks, access policies and live storage/HTTP quota use. The admin panel can show a plugin's whole surface without reading server internals.
- **One curation queue** — `CurationFinding` carries `source` (`scan`, `audit`, `decode`), `mediaFileId`, `suspect` (the audit's reasons and the recognized against the assigned identity) and `decodeErrors`; `CurationReason` adds `suspect_match` and `decode_errors`, and `getCurationFindings` filters by `source`. New: `admin.ignoreCurationFindings()`, `admin.getCurationCandidates()`, `admin.runCurationAudit()` and `admin.runCurationDecodeCheck({ libraryIds })`. Removed: `libraries.getScanFindings()`, `setScanFindingIgnored()`, `getScanFindingCandidates()`, `checkErrors()`, `getErrorsCheckStatus()`, `media.getAudit()`, `getAuditStatus()` and the `ScanFinding*`, `LibraryErrorsCheck*`, `MediaFileAuditItem`, `MediaFileAuditResponse` and `MediaFileAuditStatus` schemas.
- **Preview-first maintenance contracts** — settings import/reset, database restore and update install/rollback expose a plan, a single-use confirmation token and `maintenance:progress` admin events.
- **Library policy contracts** — library and path schemas carry nullable downloads, metadata-refresh, recognition, artwork and scanner overrides, so clients can set and clear per-library policies with `null = inherit`.
- **Preview-first admin operations** — `purgeImageCache()`, `cancelAllWorkers()`, `cancelAllWorkerOperations()`, `revokeUsersSessions()` and `terminateLiveStreams()` accept `dryRun` and return per-item results; `uninstallPlugin()` previews its targets and requires confirmation. Generated-file and storage-mode fields are available on library contracts.
- **Schema-only plugin slots** — `PluginSlotContribution` accepts `schema` and `schemaRef` alongside `action` and `element`, so a slot can contribute a host-rendered surface without shipping a custom-element bundle.
- **Plugin consent client** — `admin.getPluginGrant(id)`, `admin.approvePluginGrant(id, { capabilities? })` and `admin.revokePluginGrant(id)` wrap the grant endpoints. `PluginGrantView`, `PluginGrantStored`, `PluginGrantStatus` and `ApprovePluginGrantBody` describe the manifest declarations, hash, stored grant and server-owned action decisions; omitting `capabilities` approves all declared ones.
- **Watch-together player bridge** — `PluginUiHost` adds `play()`, `pause()`, `setRate()`, `setVolume()` and `onPlayerState()` alongside the existing `seek()` and `getPlayerState()`. `PluginUiPlayerContext` carries `sessionId`, `paused`, `rate`, `volume` and buffered ranges, and the UI slot vocabulary adds `player-overlay` and `player-controls`.
- **Deep image-constant entry** — `@reelvault/sdk/common/images` exports `IMAGE_SUPPORTED_WIDTHS`/`HEIGHTS`/`QUALITIES` without loading the full common barrel, so clients that only need a width list do not bundle every schema.
- **Compact realtime envelopes** — `RealtimeEnvelope` now marks `payload` and `occurredAt` as optional legacy aliases, and `events.getWebSocketUrl({ compact: true })` adds `?compact=1` so clients can opt into frames that carry only `data` and `timestamp`. Clients that do not opt in keep receiving both aliases.
- **Shared contract ownership** — the SDK now owns the downloads list and filters, episode navigation and session queue, admin backup targets, restore preview, merge/split, curation and progress transfer, media chapters, subtitle delay, segment decisions, discover cards and Top 10, and the `local_videos` library type. The server validates and the website consumes the same schemas.
- **Downloads and session-create now match the server** — `DownloadsClient.list(query)` sends its filters and returns paged pin/display fields, `PlaybackSessionsClient.create()` returns the queue, and `admin.restoreDatabase()` forwards `pathRemap`.
- **Unified page envelopes** — `PageResponseSchema` requires `hasMore` on every page and carries optional typed facet counts and cursor metadata. Paging, field projection, includes, sorting and filters share one query shape across resources.
- **Wider catalog filters and facets** — catalog queries accept the 1.4.0 text, decade, date, poster, file, watchlist, rating, runtime, genre and last-watched filters. `metadata.getFacets()` and the catalog filter-options contract expose typed facet buckets and available values, including resolution, audio-language and subtitle-language names.
- **Bootstrap, permissions and actions** — `reelvault.bootstrap.get()` returns the public server, setup, session, navigation and preference snapshot. `PermissionSchema`, `ActionDecisionSchema` and `ResourceActionsSchema` describe server-owned permissions and per-object `allowed` / `reason` decisions on details, media and admin DTOs.
- **Universal search** — the search client and contract cover one paginated request with text, type filters, paging and projected card fields, alongside a separate external-catalog section. Smart-play suggestions include display metadata so a client can label the next title without another lookup.
- **Watchlist, Continue Watching and watch state** — watchlist queries accept title, year and release-date sorts plus server-side filters; Continue Watching adds sort options, pins and dismissed rows; batch watch status and watch-state contracts carry progress and watched flags.
- **Viewing history** — `metadata.getHistory()`, `addHistory()` and `deleteHistory()` cover a title's recorded viewing days, and `me.exportHistory()` streams the active profile's history as CSV or JSON with optional date bounds.
- **Announcement and profile policy contracts** — the announcement banner has its own client and schema. Profiles carry `policyId`, `/me` and bootstrap carry the effective `policy`, and `ProfilePolicy*` schemas cover the admin policy endpoints (list, create, patch with `null` resetting a rule, delete, rule definitions, templates, content-rating catalog). `profiles.listPolicies()` and the `admin.*ProfilePolic*` methods call them. The `kids`, `ratingCeiling`, `blockPlayback` and `blockProfileCreation` profile fields are removed.
- **`profilePolicy` plugin capability** — `host.profilePolicies.defineRule()` adds a typed rule (boolean, number, string, enum, string list) with an optional label and description under the plugin's namespace, and `getForProfile()` reads a profile's effective rules. The testing host implements both.
- **RFC 9457 problem details** — error responses add optional `type`, `title`, `status`, `detail`, `instance` and validation `errors` alongside the existing status code, `code`, `params` and request id, so older clients stay valid.
- **Plugin manifest v2 and playback events** — manifests can declare `apiVersion`, `isolation`, permission requests, outbound hosts, quotas, a checksum and a signature. Plugins can authorize playback and observe playback lifecycle events, with typed hook and authorization contracts.
- **Admin list queries** — typed query contracts cover the admin audit, download, log, user and worker-job lists with their filters and pagination.
- **Plugin host write and auth contracts** — `PluginHost` gains `metadataWrite`, `mediaWrite` and `authProviders`, with matching capability names, permission requests and manifest fields. Plugins can update titles, user ratings, tags and watch state, move/rename/delete media files and register an authentication provider, while `createWebhookVerifier()` checks signed webhook payloads with replay protection.
- **Audio-description and subtitle flags** — audio streams carry an optional `isVisualImpaired` flag, and subtitles carry `isHearingImpaired`, `isForced`, `machineTranslated`, `foreignPartsOnly` and an optional `fps`. The fields are additive, so responses from older servers stay valid.
- **Remaining server routes exposed** — the client now covers the discover, catalog, metadata, profile-preference, download, admin, auth and plugin routes that were still missing from 1.4.0, including series preferences and Next Up rules, sidecar and curation tools, backup and log downloads, metadata merge/split previews and live playback switching. Binary endpoints return the raw response, and a new `catalog` resource exposes the filter-options contract.
- **Sequenced realtime events** — `RealtimeEnvelope` carries `version`, `type`, `seq`, `timestamp` and `data`; `events` exposes the resync handshake fields and `RealtimeEventName` is a strict union, so clients can ask for missed events after a reconnect instead of discarding the gap.
- **Tri-state audio preference** — `ProfilePreferences`, `UpdateProfilePreferences` and `ProfilePreferenceDefaults` carry `audioLanguageMode` (`pinned`, `profile` or `original`). `pinned` keeps a per-title choice first, `profile` always uses the profile language, and `original` uses the file's default track.
- **Projected Discover and details views** — `discover.getDiscoverView()` accepts `fields` and `sections`, returning only the requested metadata fields and sections. `metadata.getDetailsView()` accepts `fields` and `include`, projecting the title and similar rows and computing only the requested sections. The projected response types infer the selected fields and mark omitted sections optional.
- **Projected media-file track counts** — `MediaFileWithRelation` carries optional `audioStreamCount` and `subtitleCount`, so a list projection can ask for track totals without the `audioStreams` and `subtitles` arrays. Older responses without the counts stay valid.
- **Batch watch status** — `me.getWatchStatuses(metadataIds)` for `GET /me/watch-statuses` returns, for up to 500 titles, whether the active profile has watched, started or not started each one. A series counts as watched only when every episode is watched. `progressPercent` gives how far along an in-progress title is. `WatchStatusesResponseSchema` / `WatchStatusesResponse` describe the reply.

# v1.3.2

### Features

- **Discover recommendation fields** — `DiscoverResponse` gains optional `recommendedMovies` and `recommendedShows` (each `MetadataWithRelation[]`, one ranked list per type) and `recommendationReasons` (`RecommendationReason[]`: `{ metadataId, kind, label?, role?, seedId? }`). The reason carries a kind such as `collection`, `keyword`, `credit` or `seed` and the provider's labels (for a `credit`, also the provider's job name in `role`), so clients build the sentence in their own language. `recommendations` stays unchanged, so older clients keep working.

# v1.3.1

### Features

- **Sort by the newest file** — `MetadataSorting.sortBy` accepts `recentlyAdded`, which orders titles by when a media file was last linked to them. A show moves up when it gets new episodes; `createdAt` only records when the title was first inserted.

### Fixes

- **Profile PIN length** — `ProfilePinSchema` (4–8 characters) is the one PIN rule: `AdminCreateUserProfile` accepted up to 32 characters, a PIN that `SwitchProfile` then refused, so the profile could not be opened.
- **Download job status** — `DownloadJob.status` is the `DownloadStatus` union (`pending`, `processing`, `completed`, `failed`, `cancelled`) instead of any string.
- **Removed `PlaybackSessionResponseSchema`** — it described a `playUrl` the server never sends; `PlaybackSessionSchema` is the session the server returns.
- **Optional plugin text settings** — an optional `field.string` or `field.secret` with `minLength` or `pattern` refused an empty value, so the settings could not be saved with the field left blank; an empty optional field now parses as unset.
- **Two-factor responses** — `auth.verifyTotp` and `auth.verifyBackupCode` are typed as the sign-in result the server sends (`TwoFactorSignInResponse`: `token`, `user`), and `auth.disableTwoFactor` as `{ status: true }`; they were typed `{ success }`. The new `TwoFactorSignInResponseSchema` and `TwoFactorDisableResponseSchema` are the server's route schemas too.
- **Plugin DELETE calls** — `plugins.call(..., { method: "DELETE", body })` dropped the body.
- **Profile switch** — `profiles.switch` declares the `unlockToken` the server sends to native shells.
- **Watchlist add and remove** — typed `{ success: boolean }`, the server's declared response; the extra `added`/`removed` fields are not part of it.
- **Token refresh after a failed refresher** — when `onTokenExpired` threw synchronously, the failed refresh stayed cached and every later 401 failed until the client was recreated.
- **Token already refreshed** — a request that was sent with the old token and answered 401 after another request refreshed the token is now resent with the new token instead of refreshing again.
- **Abort during retry back-off** — aborting a request while it waited before a retry (up to 30 s after a `Retry-After`) only took effect after the wait; it now rejects at once.
- **`Retry-After`** — the jitter could resend before the time the server asked for; it now only adds to that time.
- **Malformed JSON in a successful response** — reported as a `ReelVaultError` with the status, URL and request id instead of a plain `Error`.
- **Missing path ids** — an empty id (`/libraries//scan`) is now refused before the request is sent, like an `undefined` id.
- **Base URL with a path prefix** — `baseUrl: "https://host/reelvault"` dropped the prefix from API requests and player, download and log links; every URL now keeps it.
- **GET cache** — a request with an abort signal now uses the cache (it still opts out of sharing an in-flight request); the cache now evicts the least recently used entry, and clearing it no longer lets an older request drop a newer one from in-flight sharing.
- **Clearing metadata fields** — `UpdateMetadata` (and `CreateMetadata`) accept `null` for `originalTitle`, `overview`, `tagline`, `status`, `budget` and `revenue`. `null` clears the field; an absent key leaves it unchanged. Before, a cleared field could only be omitted, so the old value stayed.
- **Plugin install upload errors** — `admin.installPluginArchive` now rejects with `ReelVaultError`, `NetworkError` or `TimeoutError` instead of a plain `Error`, carrying the status, url, request id and method like every other client request.
- **One playback command method** — `playbackSessions.sendCommand(sessionId, command)` is the single way to send a remote-control command; the duplicate `events.sendPlaybackCommand` was removed and the reply uses the shared `PlaybackCommandResponse`.
- **One source per shared contract** — `admin.createApiKey` uses `CreateApiKeyRequest` and `me.getWatchlistStatuses` uses `WatchlistStatusesResponse`. Five unused schemas (`MetadataImageSchema`, `SearchMediaInProvidersSchema`, `UpdateUserRatingSchema`, `UpdateWatchedHistorySchema`, `UpdateWatchlistSchema`) were removed.
- **Testing host behaves like the server** — markers are plugin-scoped and emit `media.markers.updated`, hook rejections and failures use production codes and isolation, access policies fail closed, event handlers are awaited and time-boxed, and storage uses JSON values with per-key locking and the server's limits.

# v1.3.0

### Features

- **Completed plays in admin analytics** — `AdminAnalyticsSchema` (`GET /admin/analytics`) carries `completedPlaysCount`, the plays in `totalPlaysCount` that finished their title. `totalPlaysCount` now also counts interrupted playback sessions that reached the minimum play time (server setting `system.analytics.minPlaySeconds`).
- **Trickplay regeneration for several titles** — `admin.regenerateTrickplay({ scope: "titles", ids, force })` queues the previews of up to 50 titles as one operation. `TrickplayRegenerateRequestSchema` accepts that shape next to the single library, title and season scopes.
- **Live session log link** — `admin.getLiveSessionLogUrl(sessionId)` returns the URL of a playback session's log archive (ZIP), served by `GET /admin/live-activity/:sessionId/log`.
- **Library scan progress** — `libraries.getScanProgress()` for `GET /libraries/scan-progress` lists the queued and running library scans with `progressPercent`, which is null while a scan discovers files. `LibraryScanProgressResponseSchema` / `LibraryScanProgressResponse` describe the reply.
- **Scan findings can be ignored** — `libraries.getScanFindings(libraryId, status)` lists the `active` or `ignored` findings and returns `counts` for both. `libraries.setScanFindingIgnored(libraryId, { filePath, ignored })` ignores a finding until it is restored, and a rescan keeps it ignored. `libraries.getScanFindingCandidates(libraryId, filePath)` searches the providers for the title parsed from the file name; a scan never runs that search. The `ScanFinding*` schemas and types describe the replies.
- **Playback view limits** — `PlaybackViewResponse.effectivePreferences` reports the bitrate cap that applies to the profile's streams (the lower of the profile and server caps, `null` when neither is set) and the HDR mode.
- **Overwrite locked fields on rematch** — the rematch body accepts `overwriteLocked` (default `false`). Locked fields keep their values unless it is `true`.
- **Notify every administrator** — `host.notifications.createForAdmins({ type, title, message?, data?, link? })` sends one notification to each administrator. Each recipient counts against the plugin's daily notification limit.
- **Code block for plugin UI** — a `code` schema node shows read-only, preformatted text that keeps its line breaks and scrolls. Plugin authors get the `code()` helper from `@reelvault/sdk/ui/schema`.
- **Profile bitrate cap** — `ProfilePreferences`, `UpdateProfilePreferences` and `ProfilePreferenceDefaults` carry `maxStreamingBitrateKbps` (0 = no limit, up to 50 000 kbps).
- **Profile HDR mode** — `ProfilePreferences`, `UpdateProfilePreferences` and `ProfilePreferenceDefaults` carry `hdrMode` (`auto` or `toneMapToSdr`). `auto` keeps passing HDR through where the device supports it; `toneMapToSdr` always converts HDR sources to SDR.
- **Backup code count** — `auth.getBackupCodesStatus()` for `GET /auth/two-factor/backup-codes`, typed by `TwoFactorBackupCodesStatusSchema` / `TwoFactorBackupCodesStatus` (`{ remaining: number | null }`).
- **Rating badge preference** — `hideRatingOverlay` in `ProfilePreferencesSchema`, `UpdateProfilePreferencesSchema` and `ProfilePreferenceDefaultsSchema`. It hides the rating badge on poster cards and defaults to off.
- **Catalog statuses** — `metadata.getStatuses()` for `GET /metadata/statuses`, with `MetadataStatusesResponseSchema` / `MetadataStatusesResponse` (`{ statuses: string[] }`).
- **Dry runs for log cleanup and trickplay deletes** — `admin.cleanupLogs(retentionDays, { dryRun })` and `admin.deleteTrickplayMany(ids, { dryRun })`. `TrickplayDeleteResult` and the log cleanup result carry `dryRun`; a dry run reports what would be removed and removes nothing.
- **Worker history purge dry run** — `PurgeWorkerHistoryOptions.dryRun` and `PurgeWorkerHistoryResponse.dryRun`; a dry run reports the counts a purge would delete and removes nothing.
- **Cancel an update** — `admin.cancelUpdate(target)` for `POST /admin/update/cancel`. `AdminUpdateCancelResponseSchema` / `AdminUpdateCancelResponse` describe the reply, and an update history entry may now have status `cancelled`.
- **Forced server updates** — `admin.installUpdate(target, { force })` and `admin.rollbackUpdate(target, { force })`. A server install or rollback is refused with `update.blocked_active_streams` while streams play, unless `force` is set.
- **Plugin configuration reset, export and import** — `admin.resetPluginConfig(id, { keys? })`, `admin.exportPluginConfig(id)` and `admin.importPluginConfig(id, file)` with `ResetPluginConfigBodySchema` and `PluginConfigExportSchema`. Exports never contain secret fields.
- **Catalog reports unavailable repositories** — `admin.getPluginCatalog()` returns `{ plugins, unavailableRepositories }`; each unavailable repository has its `repositoryId`, `repositoryName` and an `errorCode`. `PluginCatalogResultSchema` / `PluginCatalogResult` describe it.
- **Bulk plugin state and version pinning** — `admin.setPluginsEnabled({ enabled, pluginIds })` returns an outcome per plugin; `admin.setPluginPinned(id, pinned)`; `PluginAdminStatus.pinned`.
- **Refuse a plugin's CSP sources** — `PluginAdminStatus.cspDisabled` and `admin.setPluginCsp(id, enabled)` for `PUT /admin/plugins/:id/csp`.
- **Setting metadata** — `SystemSettingItemView` reports the `unit` of a number setting and `restartRequired` for settings that take effect only after a restart.
- **Server capabilities** — `ServerCapabilitiesSchema` / `ServerCapabilities` and `reelvault.capabilities.get()` for the public `GET /capabilities` endpoint (trickplay, downloads).
- **Profile PIN status** — `profiles.getPinStatus(id)` returns `{ hasPin }` for the owner's profile (`ProfilePinStatusSchema` / `ProfilePinStatus`), so settings can offer removing the PIN without ever receiving it.
- **Filtered marker list** — `media.getAllMarkers({ type, source, q, limit })` narrows the admin marker list on the server; `MediaMarkerFiltersSchema` / `MediaMarkerFilters` describe the filters. Calls without arguments behave as before.
- **Subtitle text search** — `SubtitleFiltersSchema` takes `q` (up to 200 characters); `subtitles.getAll({ q })` matches it against the label, the language and the media file id.
- **Safer database restore** — `admin.restoreDatabase(fileName, { force? })` sends the optional `force`, and `AdminDatabaseRestoreResponse` carries `preRestoreBackup`, the copy taken just before the swap.
- **Audit filter options** — `admin.getAuditOptions()` returns the resource types in the audit log and the administrators who wrote entries (`AdminAuditOptionsSchema` / `AdminAuditOptions`), for the filter dropdowns. `name` is null when the account no longer exists.
- **User list filters** — `admin.getUsers({ role, status })` narrows the account list by role (`admin` or `user`) and by status (`active` or `blocked`), next to the search.
- **Download title link** — `DownloadJob.metadataId` (nullable, also on `AdminDownloadJobSchema`) names the title the download's media file belongs to, so a download can link to its title.
- **Watchlist auto-removal preference** — profile preferences gain `watchlistAutoRemoveWatched` (boolean, off by default). When it is on, a title leaves the watchlist once the profile has watched it. The field is part of `ProfilePreferencesSchema`, `UpdateProfilePreferencesSchema` and `ProfilePreferenceDefaultsSchema`.
- **Watch state controls** — `me.resetPlaybackProgress(mediaFileId, { scope })` takes `scope`: `file` resets only that file, `title` (the default) resets every file of its title. `me.setWatchStateBulk({ mediaFileIds, watched })` marks up to 500 files watched or unwatched in one call (`WatchStateBulkSchema` / `WatchStateBulk`, `WatchStateScopeSchema` / `WatchStateScope`).
- **Update history and environment** — `admin.getUpdateHistory({ page, limit })` pages through the installs and rollbacks (`AdminUpdateHistoryPageSchema` / `AdminUpdateHistoryPage`). `AdminUpdateStatus.environment` reports the container engine (`docker`, `podman` or none), whether the server runs without root and whether systemd manages it as a `user` or `system` unit (`AdminUpdateEnvironmentSchema`).
- **Subtitle extractability** — `Subtitle.extractable` is `false` for image-based embedded tracks (PGS, VobSub), which cannot be served as text.
- **Migration status** — `admin.getDatabaseMigrations()` returns `DatabaseMigrationStatus` (`total`, `applied`, `pending`, `latest`, `migrations`).
- **Paginated marker list** — `media.getAllMarkers(query)` takes `page` next to `limit` and returns `PaginatedResponse<MediaMarker>` (`data`, `total`, `totalPages`) instead of a bare array.
- **Mark all read by type** — `notifications.markAllRead(type?)` marks only the notifications of the given type when one is passed.
- **Live activity capacity** — `AdminLiveActivityResponse` gains `capacity` (`{ limit, active }`): the server-wide stream limit and the number of slots in use.
- **Remove notifications** — `notifications.delete(id)` and `notifications.deleteMany(ids)` (up to 200) remove notifications from the caller's list and return `{ deleted }`.
- **Trickplay regeneration by scope** — `admin.regenerateTrickplay({ scope, id, force? })` (`scope` is `library`, `title` or `season`) returns `TrickplayRegenerationQueued` (`{ operationId?, matching, enqueued, remaining }`); `admin.getTrickplayRegenerationReport(operationId)` returns `TrickplayRegenerationReport` with the generated, budget-skipped, other-skipped, failed, cancelled and unfinished counts.
- **Worker schedule pause, job retry and watchdog state** — `admin.setWorkerScheduleEnabled(workerId, enabled)` returns `WorkerScheduleState` (`{ workerId, enabled, nextRunAt }`); `admin.retryWorkerJob(jobId)` returns `WorkerRetryResponse` (`{ success, jobId }` of the new job); `admin.getWorkerWatchdog()` returns `WorkerWatchdogState` with `recoveredJobs` and `lastRecoveredAt`. `WorkerSummary` gains `scheduleEnabled` and an optional `nextRunAt`.
- **Worker job list** — `admin.getWorkerJobs({ page, limit, workerId, status })` returns one page of worker jobs (`PaginatedResponse<WorkerJob>`).
- **Watchlist bulk changes and clear** — `me.bulkUpdateWatchlist({ add, remove })` (`WatchlistBulkBodySchema`) and `me.clearWatchlist()`, with `WatchlistBulkResponse` and `WatchlistClearResponse`.
- **Log filters** — `admin.getLogs({ module, exclude, from, to })` takes the same filters as the server query.
- **Settings export and import** — `admin.exportSystemSettings()` (`SystemSettingsExportSchema`) and `admin.importSystemSettings(body)` (`ImportSystemSettingsSchema`).
- **Resource history window** — `admin.getResources({ hours })` takes the history window in hours (1–168, default 24).
- **Audit search** — `admin.getAudit({ q })` matches one term against the resource id and the summary of each entry.
- **Download retry, cancel and quota** — `downloads.retry(jobId)` and `downloads.cancel(jobId)`; `MyDownloadsResponseSchema` carries `quota` (`DownloadQuotaSchema`).
- **Notification pages** — `notifications.getPage({ page, limit, unreadOnly, type })` returns `PaginatedResponse<Notification>`.
- **Audit summary** — `admin.getAuditSummary(query)` returns `AdminAuditSummary`: the `total` and one `actors` entry per administrator with `total`, `creates`, `updates`, `deletes`, `lastAt` and `name`.
- **Admin download list paging** — `admin.getDownloadJobs({ page, limit, status })` returns the page envelope with `data` (previously `jobs`) and `counts` per status.
- **Marker import** — `media.importMarkers(ndjson)` sends the NDJSON file as text/plain and returns `MarkerImportResult` (`mediaFiles` and `markers` replaced).
- **Setting change tracking** — `SystemSettingItemView` carries `updatedAt` and `lastModifiedBy`; the realtime event map has `settings:changed` (`keys`, `actorUserId`, `updatedAt`).
- **API key rotation and editing** — `admin.rotateApiKey(id)` and `admin.updateApiKey(id, { name, expiresAtDays })`; `ApiKey` carries `createdByName`.
- **Trickplay removal** — `admin.deleteTrickplay(mediaFileId)` and `admin.deleteTrickplayMany(mediaFileIds)` return `TrickplayDeleteResultSchema`; `admin.getArtifactStats()` reads the artifact rows per owner and kind.
- **Database integrity and optimize** — `admin.getDatabaseIntegrity()` (`DatabaseIntegrity`: `ok` and the messages SQLite reports) and `admin.optimizeDatabase()`.
- **Bulk stream termination** — `admin.terminateLiveStreams({ sessionIds, reason })` returns `BulkTerminateSessionsResult`: the `terminated` and `failed` counts and one result per session.
- **Change password** — `auth.changePassword({ currentPassword, newPassword })` with `ChangePasswordRequestSchema` / `ChangePasswordResponseSchema`. Every other session is revoked while the current one stays signed in.
- **Subtitle language priority list** — `subtitleFallbackLanguages` on profile preferences and preference defaults: a comma-separated list (e.g. `en,de`) tried after `subtitleLanguage`.
- **Remove from Continue Watching** — `me.dismissContinueWatching(metadataId)` hides a title without discarding resume positions.
- **Rewind on resume** — `resumeRewindSeconds` (0–30) on profile preferences and preference defaults.
- **Plugin UI switches** — `admin.getPluginUiSettings` / `updatePluginUiSettings` / `resetPluginUiSettings` with `PluginUiSettingsSchema` and `UpdatePluginUiSettingsBodySchema`: list the switchable parts of a plugin's UI (pages, dialogs, tabs, slot entries, search provider, pre-roll) and hide them individually or all at once.
- **Liveness and readiness probes** — `health.live()` and `health.ready()` for `GET /health/live` and `GET /health/ready` (`HealthLiveResponseSchema`).
- **Number setting bounds** — `SystemSettingItemView` carries `min` and `max` for number settings.
- **Stable slot entry ids** — `PluginSlotContribution.id` (optional) keys an entry in administrator interface switches, so the switch survives reordering and edits of the other entries in the same slot.
- **Plugin failure codes** — `PluginRuntimeStatus.errorCode` (optional) carries a stable code for `error`: `plugin.manifest_invalid`, `plugin.load_failed`, `plugin.already_installed` or a domain code
- **Unreadable plugin configuration is visible** — `PluginAdminStatus` (returned by the admin plugin endpoints) carries `configReadError` (`plugin.config_unreadable`) when a plugin's `config.json` exists but cannot be read. Previously the plugin silently ran on its defaults.
- **Localized plugin config text** — `label`, `description` and select option labels accept a locale map (`{ en: "…", pl: "…" }`) as well as plain text. `PluginConfigFieldSchema` and `PluginConfigFieldOptionSchema` accept both forms, so the admin configuration endpoint can return either.
- **Secret presence in plugin configuration** — `PluginConfigField.hasValue` (optional) on secret fields tells whether a value is stored, so an interface can show "set" without ever receiving the secret.
- **Plugin package details** — `PluginAdminStatus` gains `capabilities` (declared in the manifest), `installedAt`, `source`, `integrityOk` (package matched its recorded integrity at the last check) and `updateAvailable` (an enabled catalog offers a newer version).
- **Plugin install outcome** — `InstallCatalogPluginResponse` reports `previousVersion`, `direction` (`install` / `upgrade` / `downgrade` / `reinstall`) and `state` (`enabled` / `disabled` / `rolled_back` / `failed`), with `error` and `errorCode` when the new version did not load. An install no longer reports success while the plugin is not running.
- **Admin plugin client types** — `admin.getPlugins()`, `enablePlugin()`, `disablePlugin()`, `reloadPlugin()` and `reloadPlugins()` return `PluginAdminStatus`, which carries the package details and `configReadError`.
- **Plugin archive dry run** — `admin.validatePluginArchive(file)` (`POST /admin/plugins/validate`) checks an uploaded archive without installing it and returns `valid`, the plugin id and version, the installed version, the `direction` of the change and the `issues` (`severity` `error` or `warning`, a stable `code` and a raw `message`).
- **Profile update accepts null** — `UpdateProfileSchema` takes `pin: null` (remove the PIN) and `avatarUrl: null` (remove the avatar); omitted fields stay as they are.
- **Admin user sessions** — `admin.getUserSessions(userId)` lists a user's sessions that have not expired (`AdminUserSessionsPage`, never the token), `admin.revokeUserSession(userId, sessionId)` ends one, and `admin.revokeUsersSessions({ userIds })` ends every session of up to 100 users, returning `revokedSessions`. `AdminUser` carries `lastActiveAt` and `activeSessionCount`.
- **Bulk refresh** — `episodes.bulkRefresh(ids)`, `people.bulkRefresh(ids)` and `media.bulkRefresh(ids)` take up to 50 ids and return `BulkRefreshResult` (`results`, one `{ id, ok, code? }` per id; `code` is set only for a failed id).
- **Season download** — `downloads.queueSeason({ seasonId, quality?, force? })` for `POST /downloads/seasons`, typed by `QueueSeasonDownloadSchema` / `QueueSeasonDownload` and `DownloadSeasonQueueResultSchema` / `DownloadSeasonQueueResult` (`results`, one outcome per episode).
- **Library health and error-check results** — `libraries.getHealth()` for `GET /libraries/health` (`LibraryHealthResponse`: per library the last scan and each path's `exists`, `isDirectory`, `watchStatus` and `unwatchableCode`), and `libraries.getErrorsCheckStatus(operationId)` for `GET /libraries/check-errors/:operationId` (`LibraryErrorsCheckStatus`, whose `result` is set once the check has completed).
- **Bulk subtitle delete** — `subtitles.bulkDelete(ids)` for `POST /subtitles/bulk-delete`, typed by `BulkSubtitleDeleteSchema` / `BulkSubtitleDeleteResultSchema` (one outcome per id).
- **Copy profile preferences** — `profiles.copyPreferences(id, sourceProfileId)` for `POST /profiles/:id/preferences/copy` (`CopyProfilePreferencesSchema`); `CreateProfile` takes `copyPreferencesFromProfileId`.
- **Muted notification types** — `mutedNotificationTypes` (comma-separated) in `ProfilePreferencesSchema`, `UpdateProfilePreferencesSchema` and `ProfilePreferenceDefaultsSchema`.
- **Hidden menu pages** — `hiddenPages` (comma-separated) in `ProfilePreferencesSchema`, `UpdateProfilePreferencesSchema` and `ProfilePreferenceDefaultsSchema`.
- **Bulk artwork refresh and image cache purge** — `metadata.bulkRefreshImages(ids)` for `POST /metadata/bulk-refresh-images` (up to 50 titles, one `{ id, ok, code? }` result per id) and `admin.purgeImageCache()` for `POST /admin/image-cache/purge`, typed by `ImageCachePurgeResultSchema` / `ImageCachePurgeResult` (`removedFiles`, `freedBytes`).
- **Database backup upload** — `admin.uploadDatabaseBackup(file)` posts a SQLite backup to `POST /admin/database/backups/upload` and returns the stored `AdminDatabaseBackup`.
- **Subtitle upload** — `subtitles.upload({ mediaFileId, language, label?, file, fileName })` posts an SRT, WebVTT or ASS file to `POST /subtitles/upload`; the server returns the new `Subtitle`.
- **Bulk delete of media files and titles** — `media.bulkDelete(ids, { force? })` and `metadata.bulkDelete(ids, { force? })` post up to 50 ids to `POST /media-files/bulk-delete` and `POST /metadata/bulk-delete`, typed by `BulkDeleteBodySchema` / `BulkDeleteResultSchema` (one `{ id, ok, code? }` result per id). A file or title a stream is playing is held back with `media.delete_blocked_active_streams` or `metadata.delete_blocked_active_streams` unless `force` is set.
- **Subtitle provider switch** — `SubtitleProviderInfoSchema` (a subtitle provider with `enabled`) for `GET /subtitles/providers`, and `subtitles.setProviderEnabled(providerId, enabled)` for `PATCH /subtitles/providers/:providerId` (admin).
- **Playback sessions** — `playbackSessions.releaseMine()` ends every session of the calling profile (`DELETE /playback-sessions/mine`). `PlaybackSessionSummary` gains `positionSeconds` and `paused`, and `PlaybackSession` gains `heartbeatIntervalMs`.
- **Plugin validation issue parameters** — `PluginValidationIssue` carries an optional `params` next to `code`: the values the translation of the code interpolates, such as the invalid field. A client can name the exact problem in each issue of a plugin archive check.

# v1.2.2

### Features

- **Plugin-declared CSP sources** — `PluginManifest.csp` (typed via `PluginCspDirectives`, allowlisted by `PLUGIN_CSP_DIRECTIVES`) lets a plugin declare extra `img-src` / `media-src` / `connect-src` / `font-src` / `frame-src` sources for host UI content. The server validates them and appends them to the web UI Content-Security-Policy, so provider artwork and embedded players load without widening script or style execution.

# v1.2.1

### Features

- **Trickplay storage stats** — `getTrickplayStats()` and `TrickplayStatsSchema` now carry `storageBytes` and `storageBudgetBytes`, so clients can show how much of the core artifact budget (`system.artifacts.coreMaxStorageGb`) is used.

### Fixes

- **Dashboard view library contract** — `AdminDashboardViewResponseSchema.libraries` now uses `LibraryWithRelationsSchema` (`paths` + file/size stats). The previous base `LibrarySchema` stripped relations during response validation, which crashed the admin libraries page that reads the dashboard-seeded cache.
