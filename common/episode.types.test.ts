import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { defineFields, type SelectFields } from "./contract/fields";
import {
	type EpisodeByIdResponse,
	EpisodeByIdResponseSchema,
	type EpisodeWithRelations,
	EpisodeWithRelationsSchema,
} from "./episode.types";
import type { MediaFile } from "./media-file.types";

const timestamp = "2026-01-01T00:00:00.000Z";

const episodeCore = {
	id: "ep-1",
	stableKey: "meta-1-s01e01",
	seasonId: "sea-1",
	imageId: null,
	episodeType: "regular" as const,
	episodeNumber: 1,
	absoluteNumber: 1,
	title: "First",
	overview: null,
	airDate: null,
	createdAt: timestamp,
	updatedAt: timestamp,
};

const mediaFile: MediaFile = {
	id: "file-1",
	libraryId: "lib-1",
	metadataId: "meta-1",
	movieId: null,
	episodeId: "ep-1",
	fileName: "episode.mkv",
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
};

// Type-level assignments: these compile only if the public types accept the
// server-chosen preferred media file (RQ-021).
const episodeResponse: EpisodeByIdResponse = {
	...episodeCore,
	mediaFiles: [mediaFile],
	preferredMediaFileId: "file-1",
};

const episodeWithRelations: EpisodeWithRelations = {
	...episodeCore,
	mediaFiles: [mediaFile],
	preferredMediaFileId: "file-1",
};

describe("episode preferred media file", () => {
	test("the by-id response carries the server-chosen preferred file id", () => {
		expect(Value.Check(EpisodeByIdResponseSchema, episodeResponse)).toBe(true);
		expect(Value.Check(EpisodeByIdResponseSchema, { ...episodeResponse, preferredMediaFileId: null })).toBe(true);
	});

	test("absent stays accepted until the server resolves it (additive rollout)", () => {
		const { preferredMediaFileId: _absent, ...withoutPreferred } = episodeResponse;
		expect(Value.Check(EpisodeByIdResponseSchema, withoutPreferred)).toBe(true);
		expect(Value.Check(EpisodeByIdResponseSchema, { ...episodeCore })).toBe(true);
	});

	test("refuses a non-string preferred media file id", () => {
		expect(Value.Check(EpisodeByIdResponseSchema, { ...episodeResponse, preferredMediaFileId: 5 })).toBe(false);
	});

	test("the relations shape carries the same preferred file id", () => {
		expect(Value.Check(EpisodeWithRelationsSchema, episodeWithRelations)).toBe(true);
		expect(Value.Check(EpisodeWithRelationsSchema, { ...episodeWithRelations, preferredMediaFileId: null })).toBe(true);
		expect(Value.Check(EpisodeWithRelationsSchema, { ...episodeWithRelations, preferredMediaFileId: 5 })).toBe(false);
	});

	test("the preferred file id is selectable through the fields mask", () => {
		const fields = defineFields<EpisodeByIdResponse>()("preferredMediaFileId");
		expect(fields).toBe("preferredMediaFileId");
		const selected: SelectFields<EpisodeByIdResponse, "preferredMediaFileId"> = { preferredMediaFileId: "file-1" };
		expect(selected.preferredMediaFileId).toBe("file-1");
	});
});
