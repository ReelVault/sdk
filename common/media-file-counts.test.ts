import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { type MediaFileWithRelation, MediaFileWithRelationSchema } from "./media-file.types";

const timestamp = new Date("2026-01-01T00:00:00.000Z");

/** Literal fixture: the expected shape does not come from the schema under test. */
const fullFile: MediaFileWithRelation = {
	id: "file-1",
	libraryId: "lib-1",
	metadataId: "meta-1",
	movieId: "meta-1",
	episodeId: null,
	filePath: "/library/movie.mkv",
	fileName: "movie.mkv",
	formatName: "matroska",
	duration: 120,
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

describe("media file stream counts", () => {
	test("accepts projected audio and subtitle counts on a media file", () => {
		expect(Value.Check(MediaFileWithRelationSchema, { ...fullFile, audioStreamCount: 2, subtitleCount: 3 })).toBe(true);
	});

	test("keeps older responses valid without either count", () => {
		expect(Value.Check(MediaFileWithRelationSchema, fullFile)).toBe(true);
	});

	test("refuses negative or fractional stream counts", () => {
		expect(Value.Check(MediaFileWithRelationSchema, { ...fullFile, audioStreamCount: -1 })).toBe(false);
		expect(Value.Check(MediaFileWithRelationSchema, { ...fullFile, subtitleCount: 1.5 })).toBe(false);
	});
});
