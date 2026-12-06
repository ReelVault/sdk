import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { QuickConnectRequestResponseSchema, SetupStatusSchema } from "./auth";
import { BootstrapResponseSchema } from "./contract/actions";
import { EnumFilterSchema } from "./contract/filters";
import { CreateLibrarySchema, UpdateLibrarySchema } from "./library.types";
import { type MediaFileWithRelation, MediaFileWithRelationSchema } from "./media-file.types";

const timestamp = new Date("2026-01-01T00:00:00.000Z");

/** Literal fixture: the expected shape does not come from the schema under test. */
const movieFile: MediaFileWithRelation = {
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
	library: { id: "lib-1", name: "Videos", type: "local_videos", createdAt: timestamp, updatedAt: timestamp },
};

describe("media file library type", () => {
	test("accepts every library type the library schema allows, local_videos included", () => {
		expect(Value.Check(MediaFileWithRelationSchema, movieFile)).toBe(true);
		expect(Value.Check(MediaFileWithRelationSchema, { ...movieFile, library: { ...movieFile.library, type: "tv_shows" } })).toBe(true);
	});

	test("refuses a library type outside the shared list", () => {
		expect(Value.Check(MediaFileWithRelationSchema, { ...movieFile, library: { ...movieFile.library, type: "music" } })).toBe(false);
	});
});

describe("enum filter static type", () => {
	const roleFilter = EnumFilterSchema(["admin", "user"]);

	test("accepts only the listed values at runtime", () => {
		expect(Value.Check(roleFilter, "admin")).toBe(true);
		const unlisted: unknown = "guest";

		expect(Value.Check(roleFilter, unlisted)).toBe(false);
	});

	test("the static type is the union of the listed literals", () => {
		const role: typeof roleFilter.static = "user";
		// @ts-expect-error a value outside the literal list is a type error
		const invalid: typeof roleFilter.static = "guest";

		expect(role).toBe("user");
		expect(Value.Check(roleFilter, invalid)).toBe(false);
	});
});

describe("quick connect request", () => {
	test("reads a request with its initiating device", () => {
		const response = {
			code: "KMNP-QRST",
			initiator: { userAgent: "Mozilla/5.0", address: "192.0.2.10", initiatedAt: "2026-01-01T00:00:00.000Z" },
		};

		expect(Value.Check(QuickConnectRequestResponseSchema, response)).toBe(true);
	});

	test("keeps older responses without an initiator valid", () => {
		expect(Value.Check(QuickConnectRequestResponseSchema, { code: "KMNP-QRST" })).toBe(true);
	});

	test("allows an unknown user agent or address, but not a missing one", () => {
		const initiatedAt = "2026-01-01T00:00:00.000Z";

		expect(
			Value.Check(QuickConnectRequestResponseSchema, { code: "KMNP-QRST", initiator: { userAgent: null, address: null, initiatedAt } }),
		).toBe(true);
		expect(Value.Check(QuickConnectRequestResponseSchema, { code: "KMNP-QRST", initiator: { userAgent: null, initiatedAt } })).toBe(false);
	});
});

describe("library icon", () => {
	const createBase = { name: "Films", type: "movies", paths: [{ path: "/media/films" }] };

	test("the create request accepts a built-in icon, an upload reference, null for the type default, or no icon", () => {
		expect(Value.Check(CreateLibrarySchema, { ...createBase, icon: "lucide:film" })).toBe(true);
		expect(Value.Check(CreateLibrarySchema, { ...createBase, icon: "upload:2026-12-06T10:00:00.000Z" })).toBe(true);
		expect(Value.Check(CreateLibrarySchema, { ...createBase, icon: null })).toBe(true);
		expect(Value.Check(CreateLibrarySchema, createBase)).toBe(true);
	});

	test("the create request refuses an icon that is neither a string nor null", () => {
		expect(Value.Check(CreateLibrarySchema, { ...createBase, icon: 7 })).toBe(false);
	});

	test("the update request accepts clearing the icon back to the type default", () => {
		expect(Value.Check(UpdateLibrarySchema, { icon: null })).toBe(true);
	});
});

describe("setup status LAN addresses", () => {
	test("reads a setup status that lists the LAN addresses and discovery state", () => {
		const response = {
			required: true,
			tokenRequired: false,
			lanAddresses: ["http://192.168.1.10:3030", "http://10.0.0.5:3030"],
			discoveryEnabled: true,
		};

		expect(Value.Check(SetupStatusSchema, response)).toBe(true);
	});

	test("keeps a setup status without the LAN fields valid, for servers with a public URL or after setup", () => {
		expect(Value.Check(SetupStatusSchema, { required: false, tokenRequired: false })).toBe(true);
	});

	test("refuses LAN addresses that are not strings", () => {
		expect(Value.Check(SetupStatusSchema, { required: true, tokenRequired: false, lanAddresses: [3030] })).toBe(false);
	});
});

describe("bootstrap setup LAN addresses", () => {
	test("reads the bootstrap setup block with the LAN addresses and discovery state", () => {
		const setup = {
			required: true,
			tokenRequired: false,
			next: "setup",
			lanAddresses: ["http://192.168.1.10:3030"],
			discoveryEnabled: false,
		};

		expect(Value.Check(BootstrapResponseSchema.properties.setup, setup)).toBe(true);
	});

	test("keeps a bootstrap setup block without the LAN fields valid", () => {
		expect(Value.Check(BootstrapResponseSchema.properties.setup, { required: false, tokenRequired: false, next: "login" })).toBe(true);
	});
});
