import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type PreMajorChecklist, PreMajorChecklistSchema } from "./admin-client-contracts";
import {
	type AdminDatabaseBackupWithManifest,
	AdminDatabaseBackupWithManifestListSchema,
	AdminDatabaseBackupWithManifestSchema,
} from "./admin-database";
import { type MetadataWithNewContent, MetadataWithNewContentSchema } from "./discover.types";
import { LibraryScanProgressResponseSchema, ScanPhaseSchema } from "./library-scan";
import type { MediaFileWithRelation } from "./media-file.types";
import { MediaFileVideoStreamSchema } from "./media-file.types";
import { MetadataImageOptionSchema, type MetadataImageType, MetadataImageTypeSchema, SelectMetadataImageSchema } from "./metadata-images";
import {
	CreatePlaybackSessionSchema,
	SessionHdrStatusSchema,
	type SwitchPlaybackSessionBody,
	SwitchPlaybackSessionBodySchema,
	type SwitchPlaybackSessionResponse,
	SwitchPlaybackSessionResponseSchema,
} from "./playback-sessions";
import {
	AudioFilterReasonSchema,
	HdrStatusSchema,
	PlaybackDiagnosticsSchema,
	type SmartPlayResponse,
	SmartPlayResponseSchema,
} from "./stream";
import { TitleHistoryEntrySchema, TitleHistoryResponseSchema } from "./title-history.types";
import { WorkerJobSchema, WorkerOperationSchema } from "./workers";

/**
 * Responses the server sends beyond the older SDK shapes must validate, and
 * older responses without the additive fields must stay valid.
 */

const logoType: MetadataImageType = "logo";

describe("metadata image types", () => {
	test("a logo is an offered, selectable and uploadable image type", () => {
		expect(Value.Check(MetadataImageTypeSchema, logoType)).toBe(true);
		expect(
			Value.Check(MetadataImageOptionSchema, {
				providerId: "tmdb",
				providerName: "TMDB",
				externalId: "logo-1",
				type: "logo",
				url: "https://images.test/logo.png",
			}),
		).toBe(true);
		expect(Value.Check(SelectMetadataImageSchema, { providerId: "tmdb", type: "logo", url: "https://images.test/logo.png" })).toBe(true);
		expect(Value.Check(MetadataImageTypeSchema, "banner")).toBe(false);
	});
});

const switchResponse = {
	operationId: "op-1",
	mode: "transcode",
	sessionId: "sess-2",
	reasons: { video: { code: "stream.transcode" }, audio: { code: "stream.direct" } },
	audioStreamIndex: 1,
	subtitleLanguage: "eng",
	subtitlesEnabled: true,
	forcedSubtitlesOnly: false,
	subtitleId: "sub-1",
	subtitleStreamIndex: 3,
	subtitleType: "embedded",
	queue: { position: 2, total: 12 },
	segmentModes: { intro: "auto", credits: "never", recap: "ask", preview: "auto", chapter: "auto", highlight: "never" },
	hdrStatus: "toneMapped",
	playlistUrl: "/v1/playback-sessions/sess-2/playlist",
	positionSeconds: 120,
	replacedSessionId: "sess-1",
} satisfies SwitchPlaybackSessionResponse;

const switchBody: SwitchPlaybackSessionBody = { qualityProfile: "wan", maxBitrateKbps: 4000, audioStreamIndex: 1, subtitleId: null };

describe("playback HDR and live switch", () => {
	test("session creation accepts the per-device SDR hint and stays valid without it", () => {
		expect(Value.Check(CreatePlaybackSessionSchema, { mediaFileId: "file-1", forceSdr: true })).toBe(true);
		expect(Value.Check(CreatePlaybackSessionSchema, { mediaFileId: "file-1" })).toBe(true);
		expect(Value.Check(CreatePlaybackSessionSchema, { mediaFileId: "file-1", forceSdr: "yes" })).toBe(false);
		expect(Value.Check(CreatePlaybackSessionSchema, { mediaFileId: "file-1", forceSdr: null })).toBe(false);
	});

	test("the switch body carries only the in-session fields", () => {
		expect(Value.Check(SwitchPlaybackSessionBodySchema, switchBody)).toBe(true);
		expect(Value.Check(SwitchPlaybackSessionBodySchema, {})).toBe(true);
		expect(Value.Check(SwitchPlaybackSessionBodySchema, { subtitleId: "" })).toBe(false);
		expect(Value.Check(SwitchPlaybackSessionBodySchema, { maxBitrateKbps: 0 })).toBe(false);
		expect(Value.Check(SwitchPlaybackSessionBodySchema, { qualityProfile: "auto" })).toBe(false);
	});

	test("the switch response carries the HDR status as a string, not an object", () => {
		expect(Value.Check(SwitchPlaybackSessionResponseSchema, switchResponse)).toBe(true);
		expect(Value.Check(HdrStatusSchema, switchResponse.hdrStatus)).toBe(true);
		expect(Value.Check(SessionHdrStatusSchema, { hdrStatus: "direct" })).toBe(true);
		expect(Value.Check(SwitchPlaybackSessionResponseSchema, { ...switchResponse, hdrStatus: { status: "toneMapped" } })).toBe(false);
		expect(Value.Check(SwitchPlaybackSessionResponseSchema, { ...switchResponse, playlistUrl: undefined })).toBe(false);
		expect(Value.Check(SwitchPlaybackSessionResponseSchema, { ...switchResponse, positionSeconds: -1 })).toBe(false);
	});
});

describe("library scan progress", () => {
	const entry = {
		libraryId: "lib-1",
		status: "running",
		progressPercent: 42,
		phase: "enqueueing",
		totalFiles: 100,
		analyzedFiles: 80,
		changedFiles: 3,
		skippedFiles: 70,
		failedFiles: 1,
	};

	test("a scan progress row carries its phase and file counters", () => {
		expect(Value.Check(LibraryScanProgressResponseSchema, { data: [entry] })).toBe(true);
		expect(Value.Check(ScanPhaseSchema, entry.phase)).toBe(true);
		expect(Value.Check(LibraryScanProgressResponseSchema, { data: [{ ...entry, phase: "done" }] })).toBe(false);
		expect(Value.Check(LibraryScanProgressResponseSchema, { data: [{ ...entry, totalFiles: -1 }] })).toBe(false);
	});

	test("a scan progress row from an older server stays valid", () => {
		const {
			phase: _phase,
			totalFiles: _total,
			analyzedFiles: _analyzed,
			changedFiles: _changed,
			skippedFiles: _skipped,
			failedFiles: _failed,
			...legacy
		} = entry;

		expect(Value.Check(LibraryScanProgressResponseSchema, { data: [legacy] })).toBe(true);
	});

	test("a worker operation carries the scan phase and counters", () => {
		const operation = {
			id: "op-1",
			type: "library_scan",
			status: "running",
			cancelRequested: false,
			totalItems: 100,
			pendingItems: 20,
			runningItems: 1,
			completedItems: 79,
			failedItems: 0,
			cancelledItems: 0,
			progressPercent: 80,
			etaMs: null,
			scanPhase: "discovering",
			totalFiles: 100,
			analyzedFiles: 80,
			changedFiles: 3,
			skippedFiles: 70,
			failedFiles: 1,
			createdAt: "2026-01-01T00:00:00.000Z",
			updatedAt: "2026-01-01T00:00:00.000Z",
		};

		expect(Value.Check(WorkerOperationSchema, operation)).toBe(true);
		expect(Value.Check(WorkerOperationSchema, { ...operation, scanPhase: null })).toBe(true);
		expect(Value.Check(WorkerOperationSchema, { ...operation, scanPhase: "running" })).toBe(false);
		const { scanPhase: _scanPhase, ...legacy } = operation;
		expect(Value.Check(WorkerOperationSchema, legacy)).toBe(true);
	});
});

describe("worker job failure", () => {
	const job = {
		id: "job-1",
		workerId: "scanner",
		dependsOnTaskIds: [],
		status: "failed",
		priority: 0,
		attempts: 3,
		maxAttempts: 3,
		failure: {
			code: "worker.execution_failed",
			params: {},
			jobType: "scanner",
			jobId: "job-1",
			attempts: 3,
			labelKey: "notification.worker_failed",
		},
		runAt: "2026-01-01T00:00:00.000Z",
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
	};

	test("a failed job carries its failure details, and older jobs stay valid", () => {
		expect(Value.Check(WorkerJobSchema, job)).toBe(true);
		const { failure: _failure, ...legacy } = job;
		expect(Value.Check(WorkerJobSchema, legacy)).toBe(true);
	});
});

describe("playback diagnostics", () => {
	const diagnostics = {
		mediaFileId: "file-1",
		source: {
			container: "mkv",
			sizeBytes: 1000,
			duration: 7200,
			bitrateKbps: 8000,
			videoCodec: "hevc",
			videoProfile: "Main 10",
			width: 3840,
			height: 2160,
			aspectRatio: "16:9",
			frameRate: "23.976",
			pixelFormat: "yuv420p10le",
			colorRange: "tv",
			audioStreamIndex: 1,
			audioCodec: "aac",
			audioChannels: 6,
			audioChannelLayout: "5.1",
			audioLanguage: "eng",
			audioTitle: "English",
			audioBitrateKbps: 384,
		},
		session: {
			mode: "transcode",
			videoTranscode: true,
			audioTranscode: true,
			videoEncoder: "libx265",
			audioEncoder: "aac",
			targetVideoBitrateKbps: 4000,
			hwaccel: "vaapi",
			hdrStatus: "toneMapped",
			audioFilters: "loudnorm",
			audioFilterReason: "loudnorm",
			reasons: { video: { code: "stream.codec" }, audio: { code: "stream.codec" } },
			startTime: 0,
			startedAt: "2026-01-01T00:00:00.000Z",
			lastActivityAt: "2026-01-01T00:00:00.000Z",
			processId: 42,
			processExitCode: null,
			encodePositionSeconds: null,
			encodePercent: null,
			encodeSpeed: null,
		},
		buffer: null,
	};

	test("diagnostics carry the source color range and the session HDR and audio-filter fields", () => {
		expect(Value.Check(PlaybackDiagnosticsSchema, diagnostics)).toBe(true);
		expect(Value.Check(PlaybackDiagnosticsSchema, { ...diagnostics, source: { ...diagnostics.source, colorRange: null } })).toBe(true);
		expect(Value.Check(PlaybackDiagnosticsSchema, { ...diagnostics, session: { ...diagnostics.session, hdrStatus: "hdr" } })).toBe(false);
		expect(Value.Check(AudioFilterReasonSchema, "center_weighted_downmix+loudnorm")).toBe(true);
		expect(
			Value.Check(PlaybackDiagnosticsSchema, { ...diagnostics, session: { ...diagnostics.session, audioFilterReason: "loudnormx" } }),
		).toBe(false);
	});

	test("diagnostics from an older server stay valid", () => {
		const { colorRange: _colorRange, ...legacySource } = diagnostics.source;
		const { hdrStatus: _hdr, audioFilters: _filters, audioFilterReason: _reason, ...legacySession } = diagnostics.session;

		expect(Value.Check(PlaybackDiagnosticsSchema, { ...diagnostics, source: legacySource, session: legacySession })).toBe(true);
	});
});

describe("video stream color range", () => {
	const stream = {
		mediaFileId: "file-1",
		index: 0,
		codecName: "hevc",
		codecLongName: "HEVC",
		profile: "Main 10",
		width: 3840,
		height: 2160,
		pixelFormat: "yuv420p10le",
		colorTransfer: "smpte2084",
		colorPrimaries: "bt2020",
		colorSpace: "bt2020nc",
		colorRange: "tv",
		doviProfile: null,
		frameRate: "23.976",
		bitRate: 20000,
		language: null,
		title: null,
		isDefault: true,
		isForced: false,
	};
	type VideoStream = MediaFileWithRelation["videoStreams"][number];
	const typedStream: VideoStream = stream;

	test("a video stream carries its probed color range, and older streams stay valid", () => {
		expect(Value.Check(MediaFileVideoStreamSchema, typedStream)).toBe(true);
		expect(Value.Check(MediaFileVideoStreamSchema, { ...stream, colorRange: null })).toBe(true);
		const { colorRange: _colorRange, ...legacy } = stream;
		expect(Value.Check(MediaFileVideoStreamSchema, legacy)).toBe(true);
		expect(Value.Check(MediaFileVideoStreamSchema, { ...stream, colorRange: 5 })).toBe(false);
	});
});

describe("smart play specials count", () => {
	const withSpecials: SmartPlayResponse = { suggestion: null, specialsCount: 3 };

	test("a smart play response carries the specials count, and older responses stay valid", () => {
		expect(Value.Check(SmartPlayResponseSchema, withSpecials)).toBe(true);
		expect(Value.Check(SmartPlayResponseSchema, { suggestion: null })).toBe(true);
		expect(Value.Check(SmartPlayResponseSchema, { ...withSpecials, specialsCount: 1.5 })).toBe(false);
	});
});

describe("company title list", () => {
	const title = {
		id: "meta-1",
		stableKey: "tmdb:123",
		primaryProviderId: "tmdb",
		title: "Solaris",
		sortTitle: null,
		numberingMode: null,
		originalTitle: null,
		overview: null,
		tagline: null,
		type: "movie",
		status: null,
		releaseDate: "1972-05-14",
		runtimeSeconds: null,
		originCountry: null,
		budget: null,
		revenue: null,
		popularity: 0,
		matchScore: null,
		hasMissingTranslation: false,
		createdAt: new Date("2026-11-29T00:00:00.000Z"),
		updatedAt: new Date("2026-11-29T00:00:00.000Z"),
		latestMediaCreatedAt: null,
		newContent: "title",
	} satisfies MetadataWithNewContent;

	test("a company title carries its new-content fields without relations", () => {
		expect(Value.Check(MetadataWithNewContentSchema, title)).toBe(true);
		const { latestMediaCreatedAt: _latest, newContent: _newContent, ...legacy } = title;
		expect(Value.Check(MetadataWithNewContentSchema, legacy)).toBe(true);
		expect(Value.Check(MetadataWithNewContentSchema, { ...title, newContent: "episode" })).toBe(false);
	});
});

describe("database backups with manifest", () => {
	const backup: AdminDatabaseBackupWithManifest = {
		fileName: "backup-1.sqlite",
		filePath: "/backups/backup-1.sqlite",
		sizeBytes: 4096,
		createdAt: "2026-01-01T00:00:00.000Z",
		manifestStatus: "valid",
	};

	test("a backup carries its manifest status in the single and list shapes", () => {
		expect(Value.Check(AdminDatabaseBackupWithManifestSchema, backup)).toBe(true);
		expect(Value.Check(AdminDatabaseBackupWithManifestListSchema, [backup])).toBe(true);
		expect(Value.Check(AdminDatabaseBackupWithManifestSchema, { ...backup, manifestStatus: "unknown" })).toBe(false);
		const { manifestStatus: _status, ...legacy } = backup;
		expect(Value.Check(AdminDatabaseBackupWithManifestSchema, legacy)).toBe(false);
	});
});

describe("pre-major checklist details", () => {
	const checklist: PreMajorChecklist = {
		ready: true,
		blockingReasons: [],
		items: {
			backup: {
				code: "backup",
				status: "ok",
				details: { lastVerifiedAt: "2026-06-01T11:00:00.000Z", ageHours: 1, maxAgeHours: 168, validBackups: 1 },
			},
			activeStreams: { code: "active_streams", status: "ok", details: { count: 0 } },
			pendingMigrations: { code: "pending_migrations", status: "ok", details: { count: 0 } },
			watchedHistory: { code: "watched_history", status: "ok", details: { count: 10 } },
			counts: { code: "counts", status: "ok", details: { libraries: 1, mediaFiles: 2, titles: 3 } },
			diskSpace: { code: "disk_space", status: "ok", details: { usedGb: 12.5, totalGb: 100, percent: 12.5 } },
		},
	};

	test("each checklist item carries its typed details", () => {
		expect(Value.Check(PreMajorChecklistSchema, checklist)).toBe(true);
		expect(checklist.items.backup.details.validBackups).toBe(1);
		expect(checklist.items.counts.details.mediaFiles).toBe(2);
		expect(
			Value.Check(PreMajorChecklistSchema, {
				...checklist,
				items: { ...checklist.items, diskSpace: { ...checklist.items.diskSpace, details: null } },
			}),
		).toBe(true);
	});

	test("checklist details are validated, not passed through", () => {
		const { validBackups: _valid, ...backupWithoutCount } = checklist.items.backup.details;
		expect(
			Value.Check(PreMajorChecklistSchema, {
				...checklist,
				items: { ...checklist.items, backup: { ...checklist.items.backup, details: backupWithoutCount } },
			}),
		).toBe(false);
		expect(
			Value.Check(PreMajorChecklistSchema, {
				...checklist,
				items: {
					...checklist.items,
					diskSpace: { ...checklist.items.diskSpace, details: { usedGb: "12.5", totalGb: 100, percent: 12.5 } },
				},
			}),
		).toBe(false);
	});
});

describe("title history entries", () => {
	const entry = {
		id: "viewing-1",
		source: "history",
		watchedAt: "2026-01-04T18:30:00.000Z",
		position: 120,
		duration: 240,
		completed: true,
		season: 2,
		episode: 5,
	};

	test("an entry always carries completed and its season and episode numbers", () => {
		expect(Value.Check(TitleHistoryEntrySchema, entry)).toBe(true);
		expect(Value.Check(TitleHistoryEntrySchema, { ...entry, season: null, episode: null })).toBe(true);
		const { completed: _completed, ...withoutCompleted } = entry;
		expect(Value.Check(TitleHistoryEntrySchema, withoutCompleted)).toBe(false);
		const { season: _season, ...withoutSeason } = entry;
		expect(Value.Check(TitleHistoryEntrySchema, withoutSeason)).toBe(false);
		const { episode: _episode, ...withoutEpisode } = entry;
		expect(Value.Check(TitleHistoryEntrySchema, withoutEpisode)).toBe(false);
	});

	test("a title history response carries the required entry fields", () => {
		expect(
			Value.Check(TitleHistoryResponseSchema, {
				data: [entry],
				page: 1,
				limit: 20,
				total: 1,
				totalPages: 1,
				hasMore: false,
				playCount: 1,
				firstPlayedAt: "2026-01-04T18:30:00.000Z",
				lastPlayedAt: "2026-01-04T18:30:00.000Z",
			}),
		).toBe(true);
	});
});
