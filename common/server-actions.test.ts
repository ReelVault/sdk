import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { AdminUpdateStatusSchema, AdminUserSchema } from "./admin";
import { CollectionSchema, type CollectionWithRelations, CollectionWithRelationsSchema } from "./collection.types";
import {
	type MetadataDetailsViewResponse,
	MetadataDetailsViewResponseSchema,
	type PlaybackViewResponse,
	PlaybackViewResponseSchema,
} from "./composite-views";
import { type ResourceActions, ResourceActionsSchema } from "./contract/actions";
import { DownloadJobSchema } from "./downloads";
import { LibrarySchema, type LibraryWithRelations, LibraryWithRelationsSchema } from "./library.types";
import { type MediaFileWithRelation, MediaFileWithRelationSchema } from "./media-file.types";
import type { MetadataWithRelation } from "./metadata.types";
import { PluginAdminStatusSchema } from "./plugins";

/**
 * Server-owned actions are additive: every response DTO still validates without them,
 * and accepts the full policy block when the server chooses to send it.
 */

const iso = "2026-01-01T00:00:00.000Z";
const timestamp = new Date(iso);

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

/** Literal fixtures — a schema that drops a field cannot silently reshape them. */
const metadataBase: MetadataWithRelation = {
	id: "meta-1",
	stableKey: "meta-1",
	primaryProviderId: null,
	title: "Interstellar",
	sortTitle: null,
	numberingMode: null,
	originalTitle: null,
	overview: null,
	tagline: null,
	type: "movie",
	status: null,
	releaseDate: "2014-11-07",
	runtimeSeconds: null,
	originCountry: "us",
	budget: null,
	revenue: null,
	popularity: 0,
	matchScore: null,
	hasMissingTranslation: false,
	createdAt: timestamp,
	updatedAt: timestamp,
	collections: [],
	companies: [],
	genres: [],
	keywords: [],
	cast: [],
	crew: [],
	images: [],
	rating: { avgScore: 0, scores: [] },
	providers: [],
	lockedFields: [],
};

const mediaFileBase: MediaFileWithRelation = {
	id: "file-1",
	libraryId: "lib-1",
	metadataId: "meta-1",
	movieId: "meta-1",
	episodeId: null,
	filePath: "/library/interstellar.mkv",
	fileName: "interstellar.mkv",
	formatName: "matroska",
	duration: 3600,
	size: 1_000_000,
	sourceMtimeMs: null,
	bitRate: null,
	source: null,
	edition: null,
	qualityTag: null,
	isDefault: true,
	isEnabled: true,
	createdAt: timestamp,
	updatedAt: timestamp,
	videoStreams: [],
	audioStreams: [],
	subtitles: [],
	library: { id: "lib-1", name: "Movies", type: "movies", createdAt: timestamp, updatedAt: timestamp },
};

const collectionBase: CollectionWithRelations = {
	id: "col-1",
	stableKey: "col-1",
	name: "Collection",
	sortMode: "alphabetical",
	createdAt: timestamp,
	updatedAt: timestamp,
	providers: [],
	metadataCount: 1,
	posterImages: [],
};

const libraryBase: LibraryWithRelations = {
	id: "lib-1",
	name: "Movies",
	type: "movies",
	sortOrder: 0,
	imageId: null,
	icon: null,
	metadataStorageMode: "database",
	sidecarFlavor: "reelvault",
	metadataLanguage: null,
	createdAt: timestamp,
	updatedAt: timestamp,
	paths: [
		{
			id: "path-1",
			libraryId: "lib-1",
			stableKey: "path-1",
			path: "/library",
			isActive: true,
			metadataStorageMode: "database",
			createdAt: timestamp,
			updatedAt: timestamp,
		},
	],
};

const metadataDetailsBase = {
	metadata: metadataBase,
	mediaFiles: [],
	seasons: [],
	userState: { inWatchlist: false, rating: null, isWatched: false, progress: null },
	smartPlay: null,
} satisfies MetadataDetailsViewResponse;

const playbackViewBase = {
	mediaFile: mediaFileBase,
	metadata: metadataBase,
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
	createdAt: iso,
	updatedAt: iso,
};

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
};

const pluginAdminStatusBase = {
	id: "org.example.plugin",
	name: "Example",
	version: "1.0.0",
	state: "enabled",
	providers: 0,
	subtitleProviders: 0,
	jobs: 0,
	capabilities: ["metadata.read"],
	updateAvailable: false,
};

const downloadJobBase = {
	id: "job-1",
	mediaFileId: "file-1",
	metadataId: "meta-1",
	quality: "original",
	status: "completed",
	progressPercent: 100,
	sizeBytes: 1024,
	fileName: "movie.mp4",
	downloadUrl: "/v1/downloads/job-1/file",
	errorCode: null,
	createdAt: iso,
	updatedAt: iso,
};

const actionDTOs = [
	["metadata details", MetadataDetailsViewResponseSchema, metadataDetailsBase],
	["playback view", PlaybackViewResponseSchema, playbackViewBase],
	["media file detail", MediaFileWithRelationSchema, mediaFileBase],
	["collection", CollectionSchema, collectionBase],
	["collection with relations", CollectionWithRelationsSchema, collectionBase],
	["library", LibrarySchema, libraryBase],
	["library with relations", LibraryWithRelationsSchema, libraryBase],
	["admin user", AdminUserSchema, adminUserBase],
	["plugin admin status", PluginAdminStatusSchema, pluginAdminStatusBase],
	["admin update status", AdminUpdateStatusSchema, adminUpdateStatusBase],
	["download job", DownloadJobSchema, downloadJobBase],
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
