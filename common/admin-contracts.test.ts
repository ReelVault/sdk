import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { BackupTargetListSchema, BackupTargetResultSchema, BackupTargetSchema } from "./admin-backup-targets";
import {
	CurationDecodeCheckBodySchema,
	CurationFindingSchema,
	CurationFindingsQuerySchema,
	CurationIgnoreBodySchema,
	CurationMatchBodySchema,
	CurationMatchResultSchema,
} from "./admin-curation";
import { AdminDatabaseRestorePreviewSchema, AdminDatabaseRestoreRequestSchema } from "./admin-database";
import {
	MetadataMergeBodySchema,
	MetadataMergePreviewSchema,
	MetadataMergeResultSchema,
	MetadataSplitBodySchema,
	MetadataSplitPreviewSchema,
} from "./admin-merge-split";
import {
	SeriesProgressTransferBodySchema,
	SeriesProgressTransferPreviewSchema,
	SeriesProgressTransferResultSchema,
} from "./admin-progress-transfer";

describe("backup target contracts", () => {
	test("accepts each server target variant with redacted secrets", () => {
		expect(Value.Check(BackupTargetSchema, { id: "local-1", enabled: true, retentionCount: 7, type: "local", dir: "/backups" })).toBe(true);
		expect(
			Value.Check(BackupTargetSchema, {
				id: "s3-1",
				enabled: false,
				retentionCount: 1,
				type: "s3",
				endpoint: "https://s3.test",
				bucket: "vault",
				region: "eu",
				accessKeyId: "key",
				secretAccessKey: "",
				prefix: "reelvault",
				pathStyle: false,
			}),
		).toBe(true);
		expect(
			Value.Check(BackupTargetSchema, {
				id: "sftp-1",
				enabled: true,
				retentionCount: 100,
				type: "sftp",
				host: "backup.test",
				port: 22,
				username: "rv",
				privateKeyPath: "/keys/id_ed25519",
				remoteDir: "/backups",
				knownHostsPath: "/keys/known_hosts",
			}),
		).toBe(true);
	});

	test("rejects bad retention, ports and missing variant fields", () => {
		expect(Value.Check(BackupTargetSchema, { id: "local-1", enabled: true, retentionCount: 0, type: "local", dir: "/backups" })).toBe(
			false,
		);
		expect(
			Value.Check(BackupTargetSchema, {
				id: "sftp-1",
				enabled: true,
				retentionCount: 1,
				type: "sftp",
				host: "backup.test",
				port: 70_000,
				username: "rv",
				privateKeyPath: "/keys/id_ed25519",
				remoteDir: "/backups",
				knownHostsPath: "/keys/known_hosts",
			}),
		).toBe(false);
		expect(Value.Check(BackupTargetSchema, { id: "local-1", enabled: true, retentionCount: 1, type: "local" })).toBe(false);
	});

	test("list, test and run responses keep their status and result shapes", () => {
		expect(
			Value.Check(BackupTargetListSchema, [
				{
					target: { id: "local-1", enabled: true, retentionCount: 7, type: "local", dir: "/backups" },
					status: { lastSuccessAt: null, lastFailureAt: null, lastErrorCode: null, ageMs: null },
				},
			]),
		).toBe(true);
		expect(Value.Check(BackupTargetResultSchema, { id: "local-1", ok: false, code: "backup.target_unreachable", fileName: null })).toBe(
			true,
		);
		expect(Value.Check(BackupTargetResultSchema, { id: "local-1", ok: true, code: undefined, fileName: "backup.db" })).toBe(false);
	});
});

describe("database restore contracts", () => {
	const preview = {
		fileName: "backup.db",
		manifestStatus: "valid",
		backup: {
			fileName: "backup.db",
			sizeBytes: 4096,
			createdAt: "2026-11-29T00:00:00.000Z",
			serverVersion: "1.4.0",
			schemaVersion: "1.4.0",
			migrationTags: ["1.4.0_release"],
		},
		tables: [{ table: "media_files", rows: 12 }],
		migration: {
			direction: "upgrade",
			backupApplied: 10,
			liveApplied: 12,
			liveTotal: 12,
			pendingAfterRestore: 2,
			backupTags: ["1.3.5_release"],
		},
		activeStreams: 0,
		blockedByStreams: false,
		diskSpace: { requiredBytes: 4096, availableBytes: 8192, sufficient: true },
		pathRemap: {
			mappings: [{ from: "/old", to: "/new" }],
			rewrites: { libraryPaths: 1, mediaFiles: 12 },
			unmappedRoots: [],
		},
	};

	test("accepts a validated preview with the path remap counters", () => {
		expect(Value.Check(AdminDatabaseRestorePreviewSchema, preview)).toBe(true);
		expect(Value.Check(AdminDatabaseRestorePreviewSchema, { ...preview, manifestStatus: "invalid" })).toBe(false);
		expect(Value.Check(AdminDatabaseRestorePreviewSchema, { ...preview, pathRemap: { ...preview.pathRemap, rewrites: ["/old"] } })).toBe(
			false,
		);
	});

	test("preview and restore share a bounded request body", () => {
		expect(Value.Check(AdminDatabaseRestoreRequestSchema, { fileName: "backup.db" })).toBe(true);
		expect(
			Value.Check(AdminDatabaseRestoreRequestSchema, { fileName: "backup.db", force: true, pathRemap: [{ from: "/old", to: "/new" }] }),
		).toBe(true);
		expect(Value.Check(AdminDatabaseRestoreRequestSchema, { fileName: "", force: true })).toBe(false);
		expect(Value.Check(AdminDatabaseRestoreRequestSchema, { fileName: "backup.db", pathRemap: [{ from: "", to: "/new" }] })).toBe(false);
	});
});

describe("merge and split contracts", () => {
	const counts = {
		sourcesProcessed: 2,
		sourcesDeleted: 2,
		mediaFilesMoved: 4,
		seasonsTransferred: 1,
		episodesTransferred: 3,
		episodesDeduplicated: 1,
		externalIdsMoved: 2,
		externalIdsSkipped: 0,
		providerLinksMoved: 2,
		providerLinksSkipped: 0,
		collectionsMoved: 1,
		collectionsSkipped: 0,
		providerRatingsMoved: 1,
		providerRatingsSkipped: 0,
		playlistItemsMoved: 1,
		playlistItemsSkipped: 0,
		userRatingsMoved: 1,
		userRatingsSkipped: 0,
		progressMoved: 1,
		historyMoved: 1,
	};
	const conflict = { sourceId: "meta-2", kind: "external_id", detail: "same provider id", resolution: "target_wins" };

	test("merge accepts one to twenty sources and reports its counts", () => {
		expect(Value.Check(MetadataMergeBodySchema, { sourceIds: ["meta-2", "meta-3"] })).toBe(true);
		expect(Value.Check(MetadataMergeBodySchema, { sourceIds: [] })).toBe(false);
		expect(Value.Check(MetadataMergeBodySchema, { sourceIds: Array.from({ length: 21 }, (_, i) => `meta-${i}`) })).toBe(false);
		expect(
			Value.Check(MetadataMergePreviewSchema, {
				dryRun: true,
				targetId: "meta-1",
				targetTitle: "Solaris",
				sourceIds: ["meta-2"],
				summary: "1 title merged",
				counts,
				conflicts: [conflict],
			}),
		).toBe(true);
		expect(
			Value.Check(MetadataMergeResultSchema, {
				applied: true,
				targetId: "meta-1",
				sourceIds: ["meta-2"],
				summary: "1 title merged",
				counts,
				conflicts: [conflict],
			}),
		).toBe(true);
		expect(
			Value.Check(MetadataMergeResultSchema, {
				applied: false,
				targetId: "meta-1",
				sourceIds: ["meta-2"],
				summary: "1 title merged",
				counts,
				conflicts: [conflict],
			}),
		).toBe(false);
	});

	test("split previews groups and keeps pathPrefix optional", () => {
		expect(Value.Check(MetadataSplitBodySchema, { mode: "folder" })).toBe(true);
		expect(Value.Check(MetadataSplitBodySchema, { mode: "folder", pathPrefix: "/media" })).toBe(true);
		expect(Value.Check(MetadataSplitBodySchema, { mode: "library", pathPrefix: "" })).toBe(false);
		expect(
			Value.Check(MetadataSplitPreviewSchema, {
				dryRun: true,
				metadataId: "meta-1",
				mode: "library",
				summary: "2 groups",
				counts: {
					groupsFound: 2,
					groupsCreated: 1,
					mediaFilesMoved: 3,
					mediaFilesKept: 2,
					seasonsMoved: 1,
					episodesMoved: 2,
					moviesCreated: 1,
					collectionsCopied: 0,
					providerRatingsCopied: 0,
					playlistItemsCopied: 0,
					userRatingsCopied: 0,
					progressMoved: 1,
					historyMoved: 1,
					providerIdsCreated: 1,
				},
				groups: [
					{
						key: "lib-1",
						label: "Movies",
						grouping: "library",
						title: "Solaris",
						fileIds: ["file-1"],
						providerIds: { tmdb: "123" },
						keepsOriginal: true,
					},
				],
				conflicts: [],
			}),
		).toBe(true);
	});
});

describe("curation contracts", () => {
	const finding = {
		libraryId: "lib-1",
		filePath: "/media/unmatched.mkv",
		fileName: "unmatched.mkv",
		source: "scan",
		reason: "no_metadata_match",
		status: "active",
		blocked: false,
		mediaFileId: null,
		suspect: null,
		decodeErrors: null,
	};

	test("findings carry the curation state and scoped filters", () => {
		expect(Value.Check(CurationFindingSchema, finding)).toBe(true);
		expect(Value.Check(CurationFindingSchema, { ...finding, reason: "unknown" })).toBe(false);
		expect(Value.Check(CurationFindingSchema, { ...finding, source: "watcher" })).toBe(false);
		expect(
			Value.Check(CurationFindingSchema, {
				...finding,
				source: "decode",
				reason: "decode_errors",
				mediaFileId: "file-1",
				decodeErrors: "[h264] error while decoding MB 3 4",
			}),
		).toBe(true);
		expect(
			Value.Check(CurationFindingSchema, {
				...finding,
				source: "audit",
				reason: "suspect_match",
				mediaFileId: "file-1",
				suspect: {
					currentMetadata: {
						id: "meta-1",
						title: "Alien",
						originalTitle: null,
						releaseDate: "1979-05-25",
						matchScore: 0.4,
						seasonNumber: null,
						episodeNumber: null,
					},
					recognized: { title: "Aliens", year: 1986, season: null, episode: null },
					reasons: [{ code: "sequel_mismatch", severity: "high" }],
					similarityScore: 0.8,
				},
			}),
		).toBe(true);
		expect(
			Value.Check(CurationFindingsQuerySchema, { page: 1, limit: 20, status: "all", reason: "probe_failed", blocked: false, q: "match" }),
		).toBe(true);
		expect(Value.Check(CurationFindingsQuerySchema, { source: "audit", reason: "suspect_match" })).toBe(true);
		expect(Value.Check(CurationFindingsQuerySchema, { status: "pending" })).toBe(false);
		expect(Value.Check(CurationFindingsQuerySchema, { q: "x".repeat(201) })).toBe(false);
	});

	test("ignore and decode-check bodies are bounded", () => {
		expect(
			Value.Check(CurationIgnoreBodySchema, { libraryId: "lib-1", source: "decode", filePaths: ["/media/a.mkv"], ignored: true }),
		).toBe(true);
		expect(Value.Check(CurationIgnoreBodySchema, { libraryId: "lib-1", filePaths: ["/media/a.mkv"], ignored: true })).toBe(false);
		expect(Value.Check(CurationDecodeCheckBodySchema, { libraryIds: ["lib-1"] })).toBe(true);
		expect(Value.Check(CurationDecodeCheckBodySchema, { libraryIds: [] })).toBe(false);
	});

	test("match body bounds the path list and the result carries a code per path", () => {
		expect(Value.Check(CurationMatchBodySchema, { libraryId: "lib-1", metadataId: "meta-1", filePaths: ["/media/a.mkv"] })).toBe(true);
		expect(Value.Check(CurationMatchBodySchema, { libraryId: "lib-1", metadataId: "meta-1", filePaths: [] })).toBe(false);
		expect(
			Value.Check(CurationMatchBodySchema, {
				libraryId: "lib-1",
				metadataId: "meta-1",
				filePaths: Array.from({ length: 51 }, (_, i) => `/media/${i}.mkv`),
			}),
		).toBe(false);
		expect(
			Value.Check(CurationMatchResultSchema, {
				metadataId: "meta-1",
				dryRun: false,
				summary: { ok: 0, failed: 1, skipped: 0 },
				results: [{ id: "/media/a.mkv", status: "error", code: "curation.already_imported", mediaFileId: null }],
			}),
		).toBe(true);
	});
});

describe("progress transfer contracts", () => {
	const counts = {
		progressCopied: 3,
		progressUpdated: 1,
		progressSkipped: 0,
		historyCopied: 2,
		historyUpdated: 0,
		historySkipped: 1,
		sourceProgressDeleted: 0,
		sourceHistoryDeleted: 0,
	};

	test("preview and result keep the literal flags and the collision rule", () => {
		expect(
			Value.Check(SeriesProgressTransferBodySchema, { sourceProfileId: "p-1", targetProfileId: "p-2", metadataId: "meta-1", mode: "move" }),
		).toBe(true);
		expect(
			Value.Check(SeriesProgressTransferBodySchema, {
				sourceProfileId: "p-1",
				targetProfileId: "p-2",
				metadataId: "meta-1",
				mode: "clone",
			}),
		).toBe(false);
		expect(
			Value.Check(SeriesProgressTransferPreviewSchema, {
				sourceProfileId: "p-1",
				targetProfileId: "p-2",
				metadataId: "meta-1",
				mode: "copy",
				collisionRule: "newest_watched_at_wins",
				dryRun: true,
				counts,
			}),
		).toBe(true);
		expect(
			Value.Check(SeriesProgressTransferResultSchema, {
				sourceProfileId: "p-1",
				targetProfileId: "p-2",
				metadataId: "meta-1",
				mode: "copy",
				collisionRule: "newest_watched_at_wins",
				applied: true,
				counts,
			}),
		).toBe(true);
		expect(
			Value.Check(SeriesProgressTransferResultSchema, {
				sourceProfileId: "p-1",
				targetProfileId: "p-2",
				metadataId: "meta-1",
				mode: "copy",
				collisionRule: "newest_watched_at_wins",
				applied: false,
				counts,
			}),
		).toBe(false);
	});
});
