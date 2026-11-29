import { describe, expect, test } from "bun:test";
import type { MetadataItem, PluginMediaFile } from "../common";
import { PluginTestHost } from "../testing";
import type { PluginManifest } from "./manifest";
import type {
	PluginAuthProvider,
	PluginAuthResult,
	PluginHost,
	PluginMediaDeleteResult,
	PluginMediaWrite,
	PluginMetadataPatch,
	PluginMetadataWrite,
	PluginUserRatingUpdate,
	PluginWatchedUpdate,
	ReelVaultPlugin,
} from "./types";
import { PLUGIN_CAPABILITIES, PLUGIN_CAPABILITY_SET, type PluginCapabilityName } from "./vocabulary";

// These probes are checked by `bun run check-types`; the expected literals catch
// a probe that silently stops discriminating between the accepted and rejected shape.
type IsAssignable<T, U> = [T] extends [U] ? true : false;

const fullPatch: PluginMetadataPatch = {
	title: "Interstellar",
	originalTitle: "Interstellar",
	overview: "A team travels through a wormhole.",
	tagline: "Mankind was born on Earth.",
	releaseDate: "2014-11-07",
	contentRating: "PG-13",
};
const clearPatch: PluginMetadataPatch = { originalTitle: null, tagline: null, contentRating: null };
const ratingUpdate: PluginUserRatingUpdate = { metadataId: "metadata-1", profileId: "profile-3", rating: 8.5 };
const clearRating: PluginUserRatingUpdate = { metadataId: "metadata-1", profileId: "profile-3", rating: null };
const watchedUpdate: PluginWatchedUpdate = {
	metadataId: "metadata-1",
	profileId: "profile-3",
	watched: true,
	watchedAt: "2026-11-29T10:00:00.000Z",
};

const updatedMetadata: MetadataItem = {
	id: "metadata-1",
	type: "movie",
	title: "Interstellar",
	releaseDate: "2014-11-07",
	contentRating: "PG-13",
	externalIds: [{ providerId: "tmdb", entityType: "movie", externalId: "157336" }],
};
const movedFile: PluginMediaFile = {
	id: "file-1",
	metadataId: "metadata-1",
	fileName: "interstellar.mkv",
	filePath: "/library/movies/interstellar/interstellar.mkv",
	available: true,
};
const deleteResult: PluginMediaDeleteResult = { success: true };

const metadataWrite: PluginMetadataWrite = {
	update: (metadataId) => Promise.resolve({ ...updatedMetadata, id: metadataId }),
	setUserRating: () => Promise.resolve(),
	setTags: () => Promise.resolve(),
	setWatched: () => Promise.resolve(),
};
const mediaWrite: PluginMediaWrite = {
	move: (_mediaFileId, targetDirectory) => Promise.resolve({ ...movedFile, filePath: `${targetDirectory}/${movedFile.fileName}` }),
	rename: (_mediaFileId, fileName) => Promise.resolve({ ...movedFile, fileName }),
	delete: () => Promise.resolve(deleteResult),
};
const authProvider: PluginAuthProvider = {
	id: "ldap",
	displayName: "LDAP directory",
	authenticate: ({ username, password }) =>
		Promise.resolve(
			username === "ada" && password === "correct-horse"
				? { externalId: "ldap:ada", username: "ada", displayName: "Ada Lovelace", email: "ada@example.com" }
				: null,
		),
};
const registeredProviders: PluginAuthProvider[] = [];
const capableHost: Pick<PluginHost, "metadataWrite" | "mediaWrite" | "authProviders"> = {
	metadataWrite,
	mediaWrite,
	authProviders: {
		register: (provider) => {
			registeredProviders.push(provider);

			return Promise.resolve();
		},
	},
};

describe("plugin write capabilities", () => {
	test("the new capabilities are declared in the shared vocabulary", () => {
		const manifest: PluginManifest = {
			id: "org.example.sync",
			name: "Sync plugin",
			version: "1.0.0",
			entry: "./index.ts",
			capabilities: ["metadataRead", "metadataWrite", "mediaWrite", "authProvider"],
			permissions: [{ name: "authProvider", reason: "Sign in with the organisation directory" }],
		};
		const supported: IsAssignable<"metadataWrite", PluginCapabilityName> = true;
		const typo: IsAssignable<"metadataWrites", PluginCapabilityName> = false;

		expect(manifest.capabilities).toEqual(["metadataRead", "metadataWrite", "mediaWrite", "authProvider"]);
		expect(PLUGIN_CAPABILITIES).toContain("metadataWrite");
		expect(PLUGIN_CAPABILITIES).toContain("mediaWrite");
		expect(PLUGIN_CAPABILITIES).toContain("authProvider");
		expect(PLUGIN_CAPABILITY_SET.has("authProvider")).toBe(true);
		expect([supported, typo]).toEqual([true, false]);
	});

	test("the metadata patch allow-list rejects ids and relations", () => {
		const hasTitle: "title" extends keyof PluginMetadataPatch ? true : false = true;
		const hasContentRating: "contentRating" extends keyof PluginMetadataPatch ? true : false = true;
		const hasId: "id" extends keyof PluginMetadataPatch ? true : false = false;
		const hasExternalIds: "externalIds" extends keyof PluginMetadataPatch ? true : false = false;
		const hasGenres: "genres" extends keyof PluginMetadataPatch ? true : false = false;
		const acceptsClear: IsAssignable<{ overview: null }, PluginMetadataPatch> = true;
		const rejectsNumber: IsAssignable<{ title: number }, PluginMetadataPatch> = false;

		expect(fullPatch.contentRating).toBe("PG-13");
		expect(clearPatch).toEqual({ originalTitle: null, tagline: null, contentRating: null });
		expect([hasTitle, hasContentRating, hasId, hasExternalIds, hasGenres, acceptsClear, rejectsNumber]).toEqual([
			true,
			true,
			false,
			false,
			false,
			true,
			false,
		]);
	});

	test("literal update payloads and results keep their narrow types", async () => {
		expect(ratingUpdate.rating).toBe(8.5);
		expect(clearRating.rating).toBeNull();
		expect(watchedUpdate.watchedAt).toBe("2026-11-29T10:00:00.000Z");
		expect(await capableHost.metadataWrite?.update("metadata-1", fullPatch)).toEqual(updatedMetadata);
		expect(await capableHost.metadataWrite?.update("metadata-1", clearPatch)).toMatchObject({ id: "metadata-1" });
		expect(await capableHost.metadataWrite?.setUserRating(ratingUpdate)).toBeUndefined();
		expect(await capableHost.metadataWrite?.setUserRating(clearRating)).toBeUndefined();
		expect(await capableHost.metadataWrite?.setTags("metadata-1", ["sci-fi", "space"])).toBeUndefined();
		expect(await capableHost.metadataWrite?.setWatched(watchedUpdate)).toBeUndefined();
	});

	test("media writes return the updated file or a success literal", async () => {
		const requiresTrue: IsAssignable<{ success: false }, PluginMediaDeleteResult> = false;
		const hasSuccess: "success" extends keyof PluginMediaDeleteResult ? true : false = true;

		expect(await capableHost.mediaWrite?.move("file-1", "/library/movies")).toEqual({
			...movedFile,
			filePath: "/library/movies/interstellar.mkv",
		});
		expect(await capableHost.mediaWrite?.rename("file-1", "interstellar-4k.mkv")).toMatchObject({
			id: "file-1",
			fileName: "interstellar-4k.mkv",
		});
		expect(await capableHost.mediaWrite?.delete("file-1", { deleteFile: true })).toEqual({ success: true });
		expect(await capableHost.mediaWrite?.delete("file-1")).toEqual(deleteResult);
		expect([requiresTrue, hasSuccess]).toEqual([false, true]);
	});

	test("an auth provider result needs an external id; the host issues the session", async () => {
		const minimal: PluginAuthResult = { externalId: "ldap:grace" };
		const missingExternalId: IsAssignable<{ username: "grace" }, PluginAuthResult> = false;
		const nullResult: IsAssignable<null, Awaited<ReturnType<PluginAuthProvider["authenticate"]>>> = true;

		await capableHost.authProviders?.register(authProvider);
		expect(registeredProviders).toEqual([authProvider]);
		expect(await authProvider.authenticate({ username: "ada", password: "correct-horse" })).toEqual({
			externalId: "ldap:ada",
			username: "ada",
			displayName: "Ada Lovelace",
			email: "ada@example.com",
		});
		expect(await authProvider.authenticate({ username: "ada", password: "wrong" })).toBeNull();
		expect(minimal).toEqual({ externalId: "ldap:grace" });
		expect([missingExternalId, nullResult]).toEqual([false, true]);
	});

	test("a host without the new capabilities still satisfies PluginHost", async () => {
		const legacyHost: PluginHost = new PluginTestHost();
		expect(legacyHost.metadataWrite).toBeUndefined();
		expect(legacyHost.mediaWrite).toBeUndefined();
		expect(legacyHost.authProviders).toBeUndefined();

		const plugin: ReelVaultPlugin = {
			setup: async (host) => {
				await host.metadataWrite?.setTags("metadata-1", ["synced"]);
				await host.mediaWrite?.rename("file-1", "new-name.mkv");
				await host.authProviders?.register(authProvider);
			},
		};
		await plugin.setup(legacyHost);
	});
});
