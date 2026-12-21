import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	AdminUpdateInstallAllPlanSchema,
	AdminUpdateInstallAllPreviewResponseSchema,
	AdminUpdateInstallAllResponseSchema,
	AdminUpdateStatusSchema,
	AdminUpdateTargetSchema,
} from "./admin";
import { MaintenanceActionSchema } from "./admin-maintenance";
import { QuickConnectInitiateResponseSchema } from "./auth";
import { ServerCapabilitiesSchema } from "./capabilities";
import { API_CONTRACT_VERSION } from "./contract/version";
import { SERVER_DISCOVERY_DEFAULT_PORT, SERVER_DISCOVERY_PROBE, ServerDiscoveryReplySchema } from "./discovery";
import {
	PushDeviceListResponseSchema,
	PushDeviceRegistrationSchema,
	PushDeviceSchema,
	RegisterPushDeviceRequestSchema,
} from "./notification.types";
import { CastUrlResponseSchema } from "./playback-sessions";
import {
	AddPlaylistItemRequestSchema,
	CreatePlaylistRequestSchema,
	DefaultListBulkBodySchema,
	MAX_PLAYLIST_ITEMS,
	MAX_PLAYLISTS_PER_PROFILE,
	PLAYLIST_REORDER_MAX_ITEMS,
	PlaylistItemSchema,
	PlaylistItemsQuerySchema,
	PlaylistItemsResponseSchema,
	PlaylistPageSchema,
	PlaylistSchema,
	RenamePlaylistRequestSchema,
	ReorderPlaylistItemsRequestSchema,
	UpdatePlaylistRequestSchema,
} from "./playlists";

/**
 * Contract checks for capabilities, discovery, push devices, playlists and
 * combined updates. Each shape has a payload the server sends or accepts and
 * a payload that must be refused; fields the current contract always sends
 * are required, so a response missing one is refused.
 */

const ids = (count: number, prefix = "id") => Array.from({ length: count }, (_, index) => `${prefix}-${index}`);

const timestamp = "2026-12-04T10:00:00.000Z";

describe("cast in server capabilities and stream links", () => {
	test("the capabilities always report cast and discovery", () => {
		expect(Value.Check(ServerCapabilitiesSchema, { trickplay: true, downloads: true, cast: true, discovery: false })).toBe(true);
		expect(Value.Check(ServerCapabilitiesSchema, { trickplay: true, downloads: true })).toBe(false);
		expect(Value.Check(ServerCapabilitiesSchema, { trickplay: true, downloads: true, cast: "yes" })).toBe(false);
		expect(Value.Check(ServerCapabilitiesSchema, { trickplay: true, downloads: true, discovery: 1 })).toBe(false);
	});

	test("a cast URL carries the stream link and the time it stops working", () => {
		const cast = { url: "https://home.example:3030/v1/playback-sessions/cast/stream.m3u8", expiresAt: "2026-12-04T14:00:00.000Z" };

		expect(Value.Check(CastUrlResponseSchema, cast)).toBe(true);
		expect(Value.Check(CastUrlResponseSchema, { ...cast, expiresAt: "soon" })).toBe(false);
		expect(Value.Check(CastUrlResponseSchema, { ...cast, url: "" })).toBe(false);
		expect(Value.Check(CastUrlResponseSchema, { url: cast.url })).toBe(false);
	});
});

describe("LAN discovery", () => {
	test("the probe is the literal text the discovery port answers, on port 7878 by default", () => {
		expect(SERVER_DISCOVERY_PROBE).toBe("REELVAULT_DISCOVER_V1");
		expect(SERVER_DISCOVERY_DEFAULT_PORT).toBe(7878);
	});

	test("a reply carries the server id and address; announced display fields are informational", () => {
		const reply = { id: "server-1", address: "http://192.168.1.20:3030" };

		expect(Value.Check(ServerDiscoveryReplySchema, reply)).toBe(true);
		expect(
			Value.Check(ServerDiscoveryReplySchema, {
				...reply,
				name: "Living room",
				version: "1.7.0",
				apiContractVersion: API_CONTRACT_VERSION,
			}),
		).toBe(true);
		expect(Value.Check(ServerDiscoveryReplySchema, { ...reply, address: "" })).toBe(false);

		const { id: _omitted, ...withoutId } = reply;
		expect(Value.Check(ServerDiscoveryReplySchema, withoutId)).toBe(false);
	});
});

describe("push devices", () => {
	const device = {
		id: "device-1",
		platform: "android",
		appVersion: "1.7.0",
		deviceName: "Pixel 8",
		profileId: "profile-1",
		createdAt: timestamp,
		lastSeenAt: timestamp,
	};

	test("a registered device reports its platform and the profile it receives for", () => {
		expect(Value.Check(PushDeviceSchema, device)).toBe(true);
		expect(Value.Check(PushDeviceSchema, { ...device, profileId: null })).toBe(true);
		expect(Value.Check(PushDeviceSchema, { ...device, platform: "tv" })).toBe(false);
	});

	test("a registration takes an Expo push token and a phone platform, with optional app, device and profile", () => {
		expect(Value.Check(RegisterPushDeviceRequestSchema, { token: "ExponentPushToken[abc123XYZ]", platform: "ios" })).toBe(true);
		expect(
			Value.Check(RegisterPushDeviceRequestSchema, {
				token: "ExpoPushToken[abc123XYZ]",
				platform: "android",
				appVersion: "1.7.0",
				deviceName: "Pixel 8",
				profileId: "profile-1",
			}),
		).toBe(true);
	});

	test("a registration refuses a token that is not an Expo token, an empty token, an unknown platform or an empty profile", () => {
		expect(Value.Check(RegisterPushDeviceRequestSchema, { token: "fcm-token-123", platform: "android" })).toBe(false);
		expect(Value.Check(RegisterPushDeviceRequestSchema, { token: "ExpoPushToken[]", platform: "android" })).toBe(false);
		expect(Value.Check(RegisterPushDeviceRequestSchema, { token: "ExpoPushToken[abc123XYZ]", platform: "web" })).toBe(false);
		expect(Value.Check(RegisterPushDeviceRequestSchema, { token: "ExpoPushToken[abc123XYZ]", platform: "ios", profileId: "" })).toBe(false);
	});

	test("a registration reply says whether the device was created or only updated", () => {
		expect(Value.Check(PushDeviceRegistrationSchema, { device, created: true })).toBe(true);
		expect(Value.Check(PushDeviceRegistrationSchema, { device })).toBe(false);
	});

	test("the device list is an envelope of devices", () => {
		expect(Value.Check(PushDeviceListResponseSchema, { data: [device] })).toBe(true);
		expect(Value.Check(PushDeviceListResponseSchema, { data: [] })).toBe(true);
		expect(Value.Check(PushDeviceListResponseSchema, { data: [{ id: "device-1" }] })).toBe(false);
	});
});

describe("playlists", () => {
	test("a profile may own 100 playlists, and a playlist holds 500 items", () => {
		expect(MAX_PLAYLISTS_PER_PROFILE).toBe(100);
		expect(MAX_PLAYLIST_ITEMS).toBe(500);
		expect(PLAYLIST_REORDER_MAX_ITEMS).toBe(5000);
	});

	const playlist = {
		id: "playlist-1",
		name: "Weekend",
		kind: "custom",
		description: null,
		itemCount: 2,
		autoRemoveWatched: true,
		createdAt: timestamp,
		updatedAt: timestamp,
	};

	test("a playlist has a name of 1 to 200 characters, a kind code and the remove-after-watched toggle", () => {
		expect(Value.Check(PlaylistSchema, playlist)).toBe(true);
		expect(Value.Check(PlaylistSchema, { ...playlist, name: "" })).toBe(false);
		expect(Value.Check(PlaylistSchema, { ...playlist, name: "x".repeat(201) })).toBe(false);
		expect(Value.Check(PlaylistSchema, { ...playlist, kind: "smart" })).toBe(false);
		expect(Value.Check(PlaylistSchema, { ...playlist, autoRemoveWatched: "yes" })).toBe(false);
	});

	test("the system default list carries the watchlist kind code, no name and no item cap", () => {
		const defaultList = { ...playlist, name: null, kind: "watchlist", itemCount: MAX_PLAYLIST_ITEMS + 1 };

		expect(Value.Check(PlaylistSchema, defaultList)).toBe(true);
	});

	test("an item is playable or unavailable, and it stays in order by its position", () => {
		const item = { id: "item-1", metadataId: "title-1", position: 0, status: "playable", addedAt: timestamp };

		expect(Value.Check(PlaylistItemSchema, item)).toBe(true);
		expect(Value.Check(PlaylistItemSchema, { ...item, status: "unavailable" })).toBe(true);
		expect(Value.Check(PlaylistItemSchema, { ...item, status: "missing" })).toBe(false);
		expect(Value.Check(PlaylistItemSchema, { ...item, position: -1 })).toBe(false);
		expect(Value.Check(PlaylistItemSchema, { ...item, metadataId: "" })).toBe(false);
	});

	test("the playlist list is a page of playlists", () => {
		const page = { page: 1, limit: 20, total: 1, totalPages: 1, hasMore: false, data: [playlist] };

		expect(Value.Check(PlaylistPageSchema, page)).toBe(true);

		const { hasMore: _omitted, ...withoutMore } = page;
		expect(Value.Check(PlaylistPageSchema, withoutMore)).toBe(false);
	});

	test("a page of items carries hiddenCount and the per-type counts of the filtered items", () => {
		const item = { id: "item-1", metadataId: "title-1", position: 0, status: "playable", addedAt: timestamp };
		const page = {
			page: 1,
			limit: 50,
			total: 1,
			totalPages: 1,
			hasMore: false,
			data: [item],
			hiddenCount: 2,
			counts: { movie: 1, tv_show: 0 },
		};

		expect(Value.Check(PlaylistItemsResponseSchema, page)).toBe(true);
		expect(Value.Check(PlaylistItemsResponseSchema, { ...page, hiddenCount: -1 })).toBe(false);
		expect(Value.Check(PlaylistItemsResponseSchema, { ...page, counts: { movie: -1, tv_show: 0 } })).toBe(false);

		const { hiddenCount: _omitted, ...withoutHidden } = page;
		expect(Value.Check(PlaylistItemsResponseSchema, withoutHidden)).toBe(false);
		const { counts: _alsoOmitted, ...withoutCounts } = page;
		expect(Value.Check(PlaylistItemsResponseSchema, withoutCounts)).toBe(false);
	});

	test("a playlist is created with a name and an optional description, and renamed to a name of up to 200 characters", () => {
		expect(Value.Check(CreatePlaylistRequestSchema, { name: "Weekend" })).toBe(true);
		expect(Value.Check(CreatePlaylistRequestSchema, { name: "Weekend", description: null })).toBe(true);
		expect(Value.Check(CreatePlaylistRequestSchema, { name: "Weekend", autoRemoveWatched: false })).toBe(true);
		expect(Value.Check(CreatePlaylistRequestSchema, { name: "" })).toBe(false);
		expect(Value.Check(RenamePlaylistRequestSchema, { name: "Sunday" })).toBe(true);
		expect(Value.Check(RenamePlaylistRequestSchema, { name: "x".repeat(201) })).toBe(false);
	});

	test("a playlist is merge-patched by name, by the remove-after-watched toggle, or both", () => {
		expect(Value.Check(UpdatePlaylistRequestSchema, { name: "Sunday" })).toBe(true);
		expect(Value.Check(UpdatePlaylistRequestSchema, { autoRemoveWatched: false })).toBe(true);
		expect(Value.Check(UpdatePlaylistRequestSchema, { name: null })).toBe(false);
		expect(Value.Check(UpdatePlaylistRequestSchema, { autoRemoveWatched: "no" })).toBe(false);
	});

	test("playlist items take the catalog filters, and a default-list bulk body has no item cap", () => {
		expect(
			Value.Check(PlaylistItemsQuerySchema, {
				q: "blade runner",
				type: "movie",
				libraryIds: "lib-1,lib-2",
				genreIds: "18,80",
				yearFrom: 1980,
				yearTo: 1990,
				watched: "false",
			}),
		).toBe(true);
		expect(Value.Check(PlaylistItemsQuerySchema, { type: "documentary" })).toBe(false);
		expect(Value.Check(PlaylistItemsQuerySchema, { q: "x".repeat(201) })).toBe(false);
		expect(Value.Check(DefaultListBulkBodySchema, { metadataIds: ids(MAX_PLAYLIST_ITEMS + 1) })).toBe(true);
		expect(Value.Check(DefaultListBulkBodySchema, { metadataIds: [] })).toBe(false);
	});

	test("an item is added by its title id", () => {
		expect(Value.Check(AddPlaylistItemRequestSchema, { metadataId: "title-1" })).toBe(true);
		expect(Value.Check(AddPlaylistItemRequestSchema, {})).toBe(false);
	});

	test("a reorder lists each item id once, and at most the default-list page bound of them", () => {
		expect(Value.Check(ReorderPlaylistItemsRequestSchema, { itemIds: ["item-2", "item-1"] })).toBe(true);
		expect(Value.Check(ReorderPlaylistItemsRequestSchema, { itemIds: ids(MAX_PLAYLIST_ITEMS, "item") })).toBe(true);
		expect(Value.Check(ReorderPlaylistItemsRequestSchema, { itemIds: ids(MAX_PLAYLIST_ITEMS + 1, "item") })).toBe(true);
		expect(Value.Check(ReorderPlaylistItemsRequestSchema, { itemIds: ids(PLAYLIST_REORDER_MAX_ITEMS, "item") })).toBe(true);
		expect(Value.Check(ReorderPlaylistItemsRequestSchema, { itemIds: ["item-1", "item-1"] })).toBe(false);
		expect(Value.Check(ReorderPlaylistItemsRequestSchema, { itemIds: ids(PLAYLIST_REORDER_MAX_ITEMS + 1, "item") })).toBe(false);
	});
});

describe("combined server and web update", () => {
	const status = {
		serverVersion: "1.7.0",
		webVersion: "1.7.0",
		contractCompatibility: "matching",
		serverUpdateAvailable: false,
		webUpdateAvailable: false,
		webRequiresServerUpdate: false,
		serverLatest: null,
		webLatest: null,
		installType: "archive",
		flavor: "default",
		environment: { container: null, rootless: false, systemd: "user" },
		serverRollbackAvailable: false,
		webRollbackAvailable: false,
		lastCheckedAt: null,
		serverLastErrorCode: null,
		webLastErrorCode: null,
		job: null,
	};

	test("an update status always reports how the server and the web UI compare", () => {
		expect(Value.Check(AdminUpdateStatusSchema, status)).toBe(true);
		const { contractCompatibility: _omitted, ...withoutCompatibility } = status;
		expect(Value.Check(AdminUpdateStatusSchema, withoutCompatibility)).toBe(false);
		expect(Value.Check(AdminUpdateStatusSchema, { ...status, contractCompatibility: "matching" })).toBe(true);
		expect(Value.Check(AdminUpdateStatusSchema, { ...status, contractCompatibility: "server_newer" })).toBe(true);
		expect(Value.Check(AdminUpdateStatusSchema, { ...status, contractCompatibility: "web_newer" })).toBe(true);
		expect(Value.Check(AdminUpdateStatusSchema, { ...status, contractCompatibility: "updating" })).toBe(true);
		expect(Value.Check(AdminUpdateStatusSchema, { ...status, contractCompatibility: "stale" })).toBe(false);
	});

	test("the maintenance action set includes the combined install, and the update target stays server or web", () => {
		expect(Value.Check(MaintenanceActionSchema, "update-install-all")).toBe(true);
		expect(Value.Check(MaintenanceActionSchema, "update-install")).toBe(true);
		expect(Value.Check(MaintenanceActionSchema, "update-all")).toBe(false);
		expect(Value.Check(AdminUpdateTargetSchema, "all")).toBe(false);
	});

	const plan = {
		components: {
			server: { fromVersion: "1.6.0", toVersion: "1.7.0" },
			web: { fromVersion: null, toVersion: "1.7.0" },
		},
		apiContractVersion: API_CONTRACT_VERSION,
		activeStreams: 0,
		force: false,
	};

	test("a combined plan names both components with their versions", () => {
		expect(Value.Check(AdminUpdateInstallAllPlanSchema, plan)).toBe(true);
	});

	test("a combined plan without one of its two components is refused", () => {
		expect(Value.Check(AdminUpdateInstallAllPlanSchema, { ...plan, components: { server: plan.components.server } })).toBe(false);
		expect(Value.Check(AdminUpdateInstallAllPlanSchema, { ...plan, components: { web: plan.components.web } })).toBe(false);
	});

	test("a combined preview carries the confirmation token, its expiry and the plan", () => {
		const preview = { plan, confirmToken: "token-1", expiresAt: "2026-12-04T10:02:00.000Z", operationId: "op-1" };

		expect(Value.Check(AdminUpdateInstallAllPreviewResponseSchema, preview)).toBe(true);
		expect(Value.Check(AdminUpdateInstallAllPreviewResponseSchema, { ...preview, expiresAt: "soon" })).toBe(false);

		const { operationId: _omitted, ...withoutOperation } = preview;
		expect(Value.Check(AdminUpdateInstallAllPreviewResponseSchema, withoutOperation)).toBe(false);
	});

	test("a combined install reports whether it started and the version each component is installed at", () => {
		expect(Value.Check(AdminUpdateInstallAllResponseSchema, { started: true, versions: { server: "1.7.0", web: "1.7.0" } })).toBe(true);
		expect(Value.Check(AdminUpdateInstallAllResponseSchema, { started: true, versions: { server: "1.7.0" } })).toBe(false);
	});
});

describe("quick connect initiate", () => {
	test("the initiate reply keeps its three fields, and the link for a QR scan is optional", () => {
		const reply = { code: "KMNP-QRST", secret: "secret-1", expiresIn: 900 };

		expect(Value.Check(QuickConnectInitiateResponseSchema, reply)).toBe(true);
		expect(
			Value.Check(QuickConnectInitiateResponseSchema, { ...reply, url: "https://reelvault.example/quick-connect#code=KMNP-QRST" }),
		).toBe(true);
		expect(Value.Check(QuickConnectInitiateResponseSchema, { ...reply, url: "" })).toBe(false);
	});
});
