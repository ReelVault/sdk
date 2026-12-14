import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type PlaybackViewResponse, PlaybackViewResponseSchema } from "./composite-views";
import {
	type CreateMediaFile,
	EmbeddedSubtitleSchema,
	MediaFileAudioStreamSchema,
	type MediaFileWithRelation,
	MediaFileWithRelationSchema,
} from "./media-file.types";
import type { Metadata } from "./metadata.types";
import { type SubtitleEntity, SubtitleEntitySchema } from "./subtitle-entity.types";
import { type Subtitle, SubtitleSchema } from "./subtitles";

/**
 * Audio-description and subtitle flags are additive: 1.4.0 responses always
 * carry them, while older servers omit them and must stay valid. The typed
 * assignments below compile only if the public schemas expose every field.
 */

const audioTrack = {
	mediaFileId: "file-1",
	index: 1,
	codecName: "aac",
	codecLongName: "AAC (Advanced Audio Coding)",
	channels: 6,
	channelLayout: "5.1",
	sampleRate: 48000,
	bitRate: 384000,
	language: "eng",
	title: "English audio description",
	isDefault: false,
	isForced: false,
	isCommentary: false,
	isVisualImpaired: true,
};

const { isVisualImpaired: _audioFlag, ...legacyAudioTrack } = audioTrack;

const subtitleEntity = {
	id: "sub-1",
	mediaFileId: "file-1",
	language: "eng",
	label: "English",
	format: "pgs",
	type: "embedded",
	filePath: null,
	streamIndex: 3,
	isDefault: false,
	isForced: false,
	isHearingImpaired: true,
	machineTranslated: false,
	foreignPartsOnly: true,
	fps: 23.976,
	createdAt: new Date("2026-01-01T00:00:00.000Z"),
	updatedAt: new Date("2026-01-01T00:00:00.000Z"),
} satisfies SubtitleEntity;

const { machineTranslated: _entityMachine, foreignPartsOnly: _entityForeign, fps: _entityFps, ...legacySubtitleEntity } = subtitleEntity;

const subtitleDto = {
	id: "sub-2",
	mediaFileId: "file-1",
	language: "eng",
	label: "English CC",
	format: "srt",
	type: "external",
	streamIndex: null,
	contentUrl: "/v1/subtitles/sub-2/content",
	extractable: true,
	isDefault: false,
	isForced: true,
	isHearingImpaired: false,
	machineTranslated: true,
	foreignPartsOnly: false,
	fps: null,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
} satisfies Subtitle;

const { machineTranslated: _dtoMachine, foreignPartsOnly: _dtoForeign, fps: _dtoFps, ...legacySubtitleDto } = subtitleDto;

const embeddedSubtitle = {
	language: "eng",
	label: "English",
	format: "pgs",
	streamIndex: 3,
	isDefault: false,
	isForced: false,
	isHearingImpaired: true,
	machineTranslated: false,
	foreignPartsOnly: true,
	fps: 23.976,
};

const {
	machineTranslated: _embeddedMachine,
	foreignPartsOnly: _embeddedForeign,
	fps: _embeddedFps,
	...legacyEmbeddedSubtitle
} = embeddedSubtitle;

const mediaFileBase = {
	id: "file-1",
	libraryId: "lib-1",
	metadataId: "meta-1",
	movieId: "movie-1",
	episodeId: null,
	filePath: "/media/movie.mkv",
	fileName: "movie.mkv",
	formatName: "matroska",
	duration: 7200,
	size: 1_000_000,
	sourceMtimeMs: 1_760_000_000_000,
	bitRate: 8000,
	source: null,
	edition: null,
	qualityTag: "1080p",
	isDefault: true,
	isEnabled: true,
	createdAt: new Date("2026-01-01T00:00:00.000Z"),
	updatedAt: new Date("2026-01-01T00:00:00.000Z"),
	videoStreams: [],
	library: {
		id: "lib-1",
		name: "Movies",
		type: "movies" as const,
		createdAt: new Date("2026-01-01T00:00:00.000Z"),
		updatedAt: new Date("2026-01-01T00:00:00.000Z"),
	},
};

const mediaFileWithFlags: MediaFileWithRelation = { ...mediaFileBase, audioStreams: [audioTrack], subtitles: [subtitleEntity] };
const legacyMediaFile: MediaFileWithRelation = { ...mediaFileBase, audioStreams: [legacyAudioTrack], subtitles: [legacySubtitleEntity] };
const typedSubtitleEntity: SubtitleEntity = subtitleEntity;
const typedSubtitleDto: Subtitle = subtitleDto;
const typedLegacySubtitleDto: Subtitle = legacySubtitleDto;
const typedEmbeddedSubtitles: NonNullable<CreateMediaFile["subtitles"]> = [embeddedSubtitle];

const metadataBase: Metadata = {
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
	createdAt: new Date("2026-01-01T00:00:00.000Z"),
	updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const playbackViewWithFlags: PlaybackViewResponse = {
	mediaFile: mediaFileWithFlags,
	metadata: metadataBase,
	episode: null,
	markers: [],
	subtitles: [subtitleDto],
	progress: null,
	nextEpisode: null,
	effectivePreferences: { maxStreamingBitrateKbps: null, hdrMode: "auto" },
};

describe("audio description flag", () => {
	test("new media-file audio tracks carry the flag", () => {
		expect(Value.Check(MediaFileAudioStreamSchema, audioTrack)).toBe(true);
		expect(Value.Check(MediaFileWithRelationSchema, mediaFileWithFlags)).toBe(true);
		expect(mediaFileWithFlags.audioStreams[0]?.isVisualImpaired).toBe(true);
	});

	test("legacy audio tracks without the flag stay valid", () => {
		expect(Value.Check(MediaFileAudioStreamSchema, legacyAudioTrack)).toBe(true);
		expect(Value.Check(MediaFileWithRelationSchema, legacyMediaFile)).toBe(true);
		expect(legacyMediaFile.audioStreams[0]?.isVisualImpaired).toBeUndefined();
	});

	test("the flag is a validated boolean", () => {
		expect(Value.Check(MediaFileAudioStreamSchema, { ...audioTrack, isVisualImpaired: false })).toBe(true);
		expect(Value.Check(MediaFileAudioStreamSchema, { ...audioTrack, isVisualImpaired: "true" })).toBe(false);
		expect(Value.Check(MediaFileAudioStreamSchema, { ...audioTrack, isVisualImpaired: null })).toBe(false);
	});
});

describe("subtitle track flags", () => {
	test("new subtitle DTOs and media-file technical tracks carry the flags", () => {
		expect(Value.Check(SubtitleSchema, typedSubtitleDto)).toBe(true);
		expect(Value.Check(SubtitleEntitySchema, typedSubtitleEntity)).toBe(true);
		expect(Value.Check(MediaFileWithRelationSchema, mediaFileWithFlags)).toBe(true);
		expect(mediaFileWithFlags.subtitles[0]?.machineTranslated).toBe(false);
		expect(mediaFileWithFlags.subtitles[0]?.foreignPartsOnly).toBe(true);
		expect(mediaFileWithFlags.subtitles[0]?.fps).toBe(23.976);
	});

	test("embedded subtitle tracks accept the flags", () => {
		expect(Value.Check(EmbeddedSubtitleSchema, embeddedSubtitle)).toBe(true);
		expect(typedEmbeddedSubtitles[0]?.fps).toBe(23.976);
	});

	test("fps is a number or null", () => {
		expect(Value.Check(SubtitleSchema, { ...subtitleDto, fps: 25 })).toBe(true);
		expect(Value.Check(SubtitleSchema, { ...subtitleDto, fps: null })).toBe(true);
		expect(Value.Check(SubtitleEntitySchema, { ...subtitleEntity, fps: null })).toBe(true);
		expect(Value.Check(EmbeddedSubtitleSchema, { ...embeddedSubtitle, fps: null })).toBe(true);
	});

	test("legacy subtitle tracks without the flags stay valid", () => {
		expect(Value.Check(SubtitleSchema, typedLegacySubtitleDto)).toBe(true);
		expect(Value.Check(SubtitleEntitySchema, legacySubtitleEntity)).toBe(true);
		expect(Value.Check(EmbeddedSubtitleSchema, legacyEmbeddedSubtitle)).toBe(true);
		expect(Value.Check(MediaFileWithRelationSchema, legacyMediaFile)).toBe(true);
		expect(typedLegacySubtitleDto.fps).toBeUndefined();
	});

	test("the flags are validated, not passed through", () => {
		expect(Value.Check(SubtitleSchema, { ...subtitleDto, machineTranslated: "yes" })).toBe(false);
		expect(Value.Check(SubtitleEntitySchema, { ...subtitleEntity, foreignPartsOnly: null })).toBe(false);
		expect(Value.Check(EmbeddedSubtitleSchema, { ...embeddedSubtitle, machineTranslated: 1 })).toBe(false);
		expect(Value.Check(SubtitleSchema, { ...subtitleDto, fps: "23.976" })).toBe(false);
	});
});

describe("playback view tracks", () => {
	test("the view forwards audio and subtitle flags", () => {
		expect(Value.Check(PlaybackViewResponseSchema, playbackViewWithFlags)).toBe(true);
		expect(playbackViewWithFlags.mediaFile.audioStreams[0]?.isVisualImpaired).toBe(true);
		expect(playbackViewWithFlags.subtitles?.[0]?.machineTranslated).toBe(true);
		expect(playbackViewWithFlags.subtitles?.[0]?.foreignPartsOnly).toBe(false);
		expect(playbackViewWithFlags.subtitles?.[0]?.fps).toBeNull();
	});
});
