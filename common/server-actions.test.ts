import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type AdminUpdateStatus, AdminUpdateStatusSchema, type AdminUser, AdminUserSchema } from "./admin";
import { type Collection, CollectionSchema, type CollectionWithRelations, CollectionWithRelationsSchema } from "./collection.types";
import {
	type MetadataDetailsViewResponse,
	MetadataDetailsViewResponseSchema,
	type PlaybackViewResponse,
	PlaybackViewResponseSchema,
} from "./composite-views";
import { type ResourceActions, ResourceActionsSchema } from "./contract/actions";
import { type DownloadJob, DownloadJobSchema } from "./downloads";
import { type Library, LibrarySchema, type LibraryWithRelations, LibraryWithRelationsSchema } from "./library.types";
import { type MediaFileWithRelation, MediaFileWithRelationSchema } from "./media-file.types";
import { MetadataWithRelationSchema } from "./metadata.types";
import { type PluginAdminStatus, PluginAdminStatusSchema } from "./plugins";

/**
 * Server-owned actions are additive: every response DTO still validates without them,
 * and accepts the full policy block when the server chooses to send it.
 */

const fullActions = {
	play: { allowed: true },
	download: { allowed: false, reason: "download.quota_exceeded" },
	edit: { allowed: true },
	delete: { allowed: false, reason: "metadata.active_streams" },
	refresh: { allowed: true },
	identify: { allowed: true },
	manage: { allowed: true },
	install: { allowed: false, reason: "plugin.incompatible" },
	cancel: { allowed: true },
	rollback: { allowed: false, reason: "update.no_rollback" },
} satisfies ResourceActions;

// Formatted strings have no TypeBox default, so the four DTOs containing them need explicit fixtures.
const metadataDetailsBase = {
	metadata: Value.Create(MetadataWithRelationSchema),
	mediaFiles: [],
	seasons: [],
	userState: { inWatchlist: false, rating: null, isWatched: false, progress: null },
	smartPlay: null,
} satisfies MetadataDetailsViewResponse;

const playbackViewBase = {
	mediaFile: Value.Create(MediaFileWithRelationSchema),
	metadata: {},
	episode: null,
	markers: [],
	subtitles: [],
	progress: null,
	nextEpisode: null,
	effectivePreferences: { maxStreamingBitrateKbps: null, hdrMode: "auto" },
} satisfies PlaybackViewResponse;

const adminUserBase = {
	id: "user-1",
	name: "Ann",
	email: "ann@example.com",
	role: "admin",
	banned: false,
	banReason: null,
	banExpires: null,
	twoFactorEnabled: false,
	lastActiveAt: null,
	activeSessionCount: 0,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
} satisfies AdminUser;

const adminUpdateStatusBase = {
	serverVersion: "1.3.2",
	webVersion: null,
	serverUpdateAvailable: false,
	webUpdateAvailable: false,
	webRequiresServerUpdate: false,
	serverLatest: null,
	webLatest: null,
	installType: "archive",
	flavor: null,
	environment: { container: null, rootless: false, systemd: null },
	serverRollbackAvailable: false,
	webRollbackAvailable: false,
	lastCheckedAt: null,
	serverLastErrorCode: null,
	webLastErrorCode: null,
	job: null,
} satisfies AdminUpdateStatus;

const actionDTOs = [
	["metadata details", MetadataDetailsViewResponseSchema, metadataDetailsBase],
	["playback view", PlaybackViewResponseSchema, playbackViewBase],
	["media file detail", MediaFileWithRelationSchema, Value.Create(MediaFileWithRelationSchema)],
	["collection", CollectionSchema, Value.Create(CollectionSchema)],
	["collection with relations", CollectionWithRelationsSchema, Value.Create(CollectionWithRelationsSchema)],
	["library", LibrarySchema, Value.Create(LibrarySchema)],
	["library with relations", LibraryWithRelationsSchema, Value.Create(LibraryWithRelationsSchema)],
	["admin user", AdminUserSchema, adminUserBase],
	["plugin admin status", PluginAdminStatusSchema, Value.Create(PluginAdminStatusSchema)],
	["admin update status", AdminUpdateStatusSchema, adminUpdateStatusBase],
	["download job", DownloadJobSchema, Value.Create(DownloadJobSchema)],
] as const;

describe("server-owned actions on response DTOs", () => {
	test("the full policy block is a valid ResourceActions payload", () => {
		expect(Value.Check(ResourceActionsSchema, fullActions)).toBe(true);
	});

	test("every DTO accepts a full actions object", () => {
		for (const [_name, schema, base] of actionDTOs) {
			expect(Value.Check(schema, { ...base, actions: fullActions })).toBe(true);
		}
	});

	test("every DTO still accepts a response without actions", () => {
		for (const [_name, schema, base] of actionDTOs) {
			expect(Value.Check(schema, base)).toBe(true);
		}
	});

	test("the actions field is validated, not passed through", () => {
		for (const [_name, schema, base] of actionDTOs) {
			expect(Value.Check(schema, { ...base, actions: { play: { allowed: "yes" } } })).toBe(false);
			expect(Value.Check(schema, { ...base, actions: "allowed" })).toBe(false);
		}
	});
});

/** Reading `.actions` from a value annotated with the exported type is a compile-time check that the field exists. */
describe("resource DTO types expose actions", () => {
	test("composite views", () => {
		const metadataDetails: MetadataDetailsViewResponse = { ...metadataDetailsBase, actions: fullActions };
		const playbackView: PlaybackViewResponse = { ...playbackViewBase, actions: fullActions };
		const mediaFile: MediaFileWithRelation = { ...Value.Create(MediaFileWithRelationSchema), actions: fullActions };

		expect(metadataDetails.actions).toEqual(fullActions);
		expect(playbackView.actions).toEqual(fullActions);
		expect(mediaFile.actions).toEqual(fullActions);
	});

	test("collections and libraries, including their relation composites", () => {
		const collection: Collection = { ...Value.Create(CollectionSchema), actions: fullActions };
		const collectionWithRelations: CollectionWithRelations = { ...Value.Create(CollectionWithRelationsSchema), actions: fullActions };
		const library: Library = { ...Value.Create(LibrarySchema), actions: fullActions };
		const libraryWithRelations: LibraryWithRelations = { ...Value.Create(LibraryWithRelationsSchema), actions: fullActions };

		expect(collection.actions).toEqual(fullActions);
		expect(collectionWithRelations.actions).toEqual(fullActions);
		expect(library.actions).toEqual(fullActions);
		expect(libraryWithRelations.actions).toEqual(fullActions);
	});

	test("admin DTOs", () => {
		const adminUser: AdminUser = { ...adminUserBase, actions: fullActions };
		const pluginAdminStatus: PluginAdminStatus = { ...Value.Create(PluginAdminStatusSchema), actions: fullActions };
		const adminUpdateStatus: AdminUpdateStatus = { ...adminUpdateStatusBase, actions: fullActions };
		const downloadJob: DownloadJob = { ...Value.Create(DownloadJobSchema), actions: fullActions };

		expect(adminUser.actions).toEqual(fullActions);
		expect(pluginAdminStatus.actions).toEqual(fullActions);
		expect(adminUpdateStatus.actions).toEqual(fullActions);
		expect(downloadJob.actions).toEqual(fullActions);
	});

	test("a DTO without actions keeps its existing state block", () => {
		const metadataDetails: MetadataDetailsViewResponse = metadataDetailsBase;
		const adminUpdateStatus: AdminUpdateStatus = adminUpdateStatusBase;
		const downloadJob: DownloadJob = Value.Create(DownloadJobSchema);

		expect(metadataDetails.actions).toBeUndefined();
		expect(metadataDetails.userState).toBeDefined();
		expect(adminUpdateStatus.actions).toBeUndefined();
		expect(adminUpdateStatus.job).toBeDefined();
		expect(downloadJob.actions).toBeUndefined();
		expect(downloadJob.status).toBeDefined();
	});
});
