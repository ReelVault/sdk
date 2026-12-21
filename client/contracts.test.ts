import { describe, expect, expectTypeOf, test } from "bun:test";

import type { AdminUserProfile, AdminUserSessionsPage } from "../common/admin-users";
import { BASE_URL, recordingClient } from "../tests/helpers/recording-client";
import { ReelVaultValidationError } from "./index";

/**
 * Request contracts of the client: each method sends the documented method, path and body,
 * and a path with a missing identifier never reaches the network. A recording fetcher stands
 * in for the server, so these checks run without one.
 */

describe("admin requests", () => {
	test("trickplay regeneration sends the titles scope and its ids unchanged", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.bulkRegenerateTrickplay({ scope: "titles", ids: ["title-1", "title-2"], force: false });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/trickplay/bulk-regenerate`,
				body: { scope: "titles", ids: ["title-1", "title-2"], force: false },
			},
		]);
	});

	test("the trickplay report is read from its operation", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.getTrickplayRegenerationReport("op-1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/operations/op-1/report`, body: undefined }]);
	});

	test("live stream termination sends the session ids and the reason", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.terminateLiveStreams({ ids: ["session-1"], reason: "maintenance" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/live-activity/terminate`,
				body: { ids: ["session-1"], reason: "maintenance" },
			},
		]);
	});

	test("the live session log link points at the session's log route, with the id encoded", () => {
		const { client } = recordingClient();

		expect(client.admin.logs.getLiveSessionLogUrl("sess/1")).toBe(`${BASE_URL}/admin/live-activity/sess%2F1/log`);
	});

	test("plugin enable and disable sends every plugin id in one request", async () => {
		const { client, sent } = recordingClient();

		await client.admin.plugins.bulkUpdate({ ids: ["plugin-1", "plugin-2"], patch: { enabled: false } });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/plugins/bulk-update`, body: { ids: ["plugin-1", "plugin-2"], patch: { enabled: false } } },
		]);
	});
});

describe("bulk requests", () => {
	test("media files send their ids, with the force flag when it is given", async () => {
		const { client, sent } = recordingClient();

		await client.media.bulkDelete(["media-1"], { force: true });
		await client.media.bulkRefresh(["media-1"]);

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/media-files/bulk-delete`, body: { ids: ["media-1"], force: true } },
			{ method: "POST", url: `${BASE_URL}/media-files/bulk-refresh`, body: { ids: ["media-1"] } },
		]);
	});

	test("the media file list sends its include fragments and field projection", async () => {
		const { client, sent } = recordingClient({ data: [] });

		await client.media.list({ include: ["streams", "state"], fields: "id,fileName" });

		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/media-files");
		expect(url.searchParams.getAll("include")).toEqual(["streams", "state"]);
		expect(url.searchParams.get("fields")).toBe("id,fileName");
	});

	test("metadata, episodes and subtitles each post their own bulk route", async () => {
		const { client, sent } = recordingClient();

		await client.metadata.bulkDelete(["title-1"]);
		await client.episodes.bulkRefresh(["episode-1"]);
		await client.subtitles.bulkDelete(["subtitle-1"]);

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/metadata/bulk-delete`, body: { ids: ["title-1"] } },
			{ method: "POST", url: `${BASE_URL}/episodes/bulk-refresh`, body: { ids: ["episode-1"] } },
			{ method: "POST", url: `${BASE_URL}/subtitles/bulk-delete`, body: { ids: ["subtitle-1"] } },
		]);
	});

	test("watch state changes post the files to the watched-history bulk route", async () => {
		const { client, sent } = recordingClient();

		await client.me.bulkCreateWatchedHistory(["media-1"]);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/watched-history/bulk-create`, body: { ids: ["media-1"] } }]);
	});

	test("watch state removal posts the files to the watched-history bulk-delete route", async () => {
		const { client, sent } = recordingClient();

		await client.me.bulkDeleteWatchedHistory(["media-1", "media-2"]);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/watched-history/bulk-delete`, body: { ids: ["media-1", "media-2"] } }]);
	});

	test("a playback command is sent once through the session commands route", async () => {
		const { client, sent } = recordingClient();

		await client.playbackSessions.sendCommand("session-1", { type: "seek", relative: -10 });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/playback-sessions/session-1/commands`,
				body: { type: "seek", relative: -10 },
			},
		]);
	});
});

describe("profile requests", () => {
	test("creating a profile sends the policy id unchanged", async () => {
		const { client, sent } = recordingClient();

		await client.profiles.create({ name: "Kids", policyId: "policy-kids" });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/profiles`, body: { name: "Kids", policyId: "policy-kids" } }]);
	});

	test("updating a profile sends the policy id unchanged", async () => {
		const { client, sent } = recordingClient();

		await client.profiles.update("p-1", { policyId: null });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/profiles/p-1`, body: { policyId: null } }]);
	});

	test("admin profile writes send the policy id unchanged", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.createProfile("u-1", { name: "Kids", policyId: "policy-kids" });
		await client.admin.users.updateProfile("u-1", "p-1", { policyId: null });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/users/u-1/profiles`, body: { name: "Kids", policyId: "policy-kids" } },
			{ method: "PATCH", url: `${BASE_URL}/admin/users/u-1/profiles/p-1`, body: { policyId: null } },
		]);
	});
});

describe("library requests", () => {
	test("the library list sends its scan and health includes", async () => {
		const { client, sent } = recordingClient({ data: [] });

		await client.libraries.list({ include: ["scan", "health"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/libraries");
		expect(url.searchParams.getAll("include")).toEqual(["scan", "health"]);
	});
});

describe("server state requests", () => {
	test("server, capabilities, setup and announcement are public GETs", async () => {
		const { client, sent } = recordingClient();

		await client.server.get();
		await client.server.get({ include: ["capabilities"] });
		await client.server.getCapabilities();
		await client.setup.get();
		await client.announcement.get();

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/server`,
			`GET ${BASE_URL}/server?include=capabilities`,
			`GET ${BASE_URL}/server/capabilities`,
			`GET ${BASE_URL}/setup`,
			`GET ${BASE_URL}/announcement`,
		]);
	});

	test("the caller's permissions and navigation are separate reads", async () => {
		const { client, sent } = recordingClient();

		await client.me.getPermissions();
		await client.me.getNavigation();

		expect(sent.map((request) => request.url)).toEqual([`${BASE_URL}/me/permissions`, `${BASE_URL}/me/navigation`]);
	});
});

describe("path guard", () => {
	test("a missing identifier is refused before any request is sent", async () => {
		const { client, sent } = recordingClient();
		const attempt = async () => await client.admin.sidecars.getTrickplayRegenerationReport("undefined");

		await expect(attempt()).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("a plugin path refusal names the dispatch method and target URL it meant to send, and sends nothing", async () => {
		const { client, sent } = recordingClient();

		const plain = await client.plugins.call("p-1", "..").then(
			() => null,
			(error: unknown) => error,
		);
		expect(plain).toBeInstanceOf(ReelVaultValidationError);
		if (plain instanceof ReelVaultValidationError) {
			expect(plain.method).toBe("GET");
			expect(plain.url).toBe(`${BASE_URL}/ext/p-1/..`);
		}

		const posted = await client.plugins.call("p-1", "..", { body: { title: "t1" } }).then(
			() => null,
			(error: unknown) => error,
		);
		expect(posted).toBeInstanceOf(ReelVaultValidationError);
		if (posted instanceof ReelVaultValidationError) {
			expect(posted.method).toBe("POST");
			expect(posted.url).toBe(`${BASE_URL}/ext/p-1/..`);
		}

		const explicit = await client.plugins.callRaw("p-1", "../config.json", { method: "PUT", body: { title: "t1" } }).then(
			() => null,
			(error: unknown) => error,
		);
		expect(explicit).toBeInstanceOf(ReelVaultValidationError);
		if (explicit instanceof ReelVaultValidationError) {
			expect(explicit.method).toBe("PUT");
			expect(explicit.url).toBe(`${BASE_URL}/ext/p-1/../config.json`);
		}

		const asset = await client.plugins.getUiAsset("p-1", "../app.js").then(
			() => null,
			(error: unknown) => error,
		);
		expect(asset).toBeInstanceOf(ReelVaultValidationError);
		if (asset instanceof ReelVaultValidationError) {
			expect(asset.method).toBe("GET");
			expect(asset.url).toBe(`${BASE_URL}/plugins/ui/p-1/../app.js`);
		}

		// A leading-slash path names the URL dispatch would build from the
		// stripped path — one slash after the plugin id, never two.
		const slashDotDot = await client.plugins.call("p-1", "/..").then(
			() => null,
			(error: unknown) => error,
		);
		expect(slashDotDot).toBeInstanceOf(ReelVaultValidationError);
		if (slashDotDot instanceof ReelVaultValidationError) {
			expect(slashDotDot.method).toBe("GET");
			expect(slashDotDot.url).toBe(`${BASE_URL}/ext/p-1/..`);
		}

		const slashEscape = await client.plugins.call("p-1", "/../x").then(
			() => null,
			(error: unknown) => error,
		);
		expect(slashEscape).toBeInstanceOf(ReelVaultValidationError);
		if (slashEscape instanceof ReelVaultValidationError) {
			expect(slashEscape.url).toBe(`${BASE_URL}/ext/p-1/../x`);
		}

		const slashAsset = await client.plugins.getUiAsset("p-1", "/../app.js").then(
			() => null,
			(error: unknown) => error,
		);
		expect(slashAsset).toBeInstanceOf(ReelVaultValidationError);
		if (slashAsset instanceof ReelVaultValidationError) {
			expect(slashAsset.url).toBe(`${BASE_URL}/plugins/ui/p-1/../app.js`);
		}

		expect(sent).toEqual([]);
	});

	test("an id that cannot be encoded is refused as a validation error instead of throwing from the encoder", async () => {
		const { client, sent } = recordingClient();

		await expect(client.metadata.get("\uD800")).rejects.toThrow(ReelVaultValidationError);
		await expect(client.plugins.call("\uD800", "reports")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("a dot-segment id is refused before any request, raw or percent-encoded, in every resource and plugin dispatch", async () => {
		const { client, sent } = recordingClient();

		// `encodeURIComponent` leaves dots alone and the URL parser collapses a
		// bare "."/`..` segment into the parent route: as an id it would read
		// the collection (or escape `/ext/<pluginId>/`) instead of the resource.
		for (const id of [".", "..", "%2e%2e", "%2E%2E", ".%2e", "%2e."]) {
			await expect(client.metadata.get(id)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.downloads.getDownloadStatus(id)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.call(id, "admin/users")).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.callRaw(id, "admin/users")).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.dispatch(id)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.getUiAsset(id, "app.js")).rejects.toThrow(ReelVaultValidationError);
		}
		expect(sent).toEqual([]);

		// The synchronous builders refuse the same ids by throwing, like every
		// other synchronous URL builder, instead of collapsing to `/v1/`.
		for (const id of [".", "..", "%2e%2e"]) {
			expect(() => client.images.getUrl(id)).toThrow(ReelVaultValidationError);
			expect(() => client.downloads.getFileUrl(id)).toThrow(ReelVaultValidationError);
		}
		expect(sent).toEqual([]);

		// Dots inside a longer id are not dot segments and still address their route.
		await client.metadata.get("a.b");
		await client.metadata.get("...");
		expect(client.images.getUrl(".hidden")).toBe(`${BASE_URL}/images/.hidden`);
		await client.plugins.call("org.example.plugin", "app.min.js");
		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/metadata/a.b`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/metadata/...`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/ext/org.example.plugin/app.min.js`, body: undefined },
		]);
	});

	test("an unencodable or escaping plugin path is refused as a validation error instead of reaching the network", async () => {
		const { client, sent } = recordingClient();

		// A lone surrogate in the path argument is the same caller-input flaw as one in the
		// plugin id: it must reject like the id, not go out as the replacement character.
		for (const path of ["\uD800", "a/\uD800/b"]) {
			await expect(client.plugins.call("p-1", path)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.callRaw("p-1", path)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.getUiAsset("p-1", path)).rejects.toThrow(ReelVaultValidationError);
		}
		await expect(client.plugins.call("p-1", "../config.json")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);

		await client.plugins.call("p-1", "café");
		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/ext/p-1/café`, body: undefined }]);
	});

	test("a plugin path with control characters is refused before any request, raw or encoded", async () => {
		const { client, sent } = recordingClient();
		const nul = String.fromCharCode(0);
		const nel = String.fromCharCode(0x85);

		// Tab/LF/CR between dots re-form `..` only inside the URL parser, after this
		// guard has passed; every other C0/C1 control — raw, or reached by decoding
		// once — has no legitimate place in a plugin path either.
		for (const path of [
			".\t./.\t./admin/users",
			".\t./x",
			".\n./x",
			".\r./x",
			"a\tb",
			"a\nb",
			"a\rb",
			`a${nul}b`,
			`a${nel}b`,
			"%2e%09%2e/x",
			"a%09b",
			"a%0Ab",
			"a%0Db",
			"a%00b",
			"a%C2%85b",
		]) {
			await expect(client.plugins.call("p-1", path)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.callRaw("p-1", path)).rejects.toThrow(ReelVaultValidationError);
			await expect(client.plugins.getUiAsset("p-1", path)).rejects.toThrow(ReelVaultValidationError);
		}
		expect(sent).toEqual([]);

		await client.plugins.call("p-1", "normal/path");
		await client.plugins.call("p-1", "app.min.js");
		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/ext/p-1/normal/path`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/ext/p-1/app.min.js`, body: undefined },
		]);
	});
});

describe("plugin requests", () => {
	test("a DELETE call to a plugin route carries its body", async () => {
		const { client, sent } = recordingClient();

		await client.plugins.call("org.example.plugin", "reports", { method: "DELETE", body: { ids: ["r1"] } });

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/ext/org.example.plugin/reports`, body: { ids: ["r1"] } }]);
	});

	test("a body that cannot be serialized rejects instead of throwing synchronously", async () => {
		const { client, sent } = recordingClient();
		const circular: Record<string, unknown> = { title: "loop" };
		circular.self = circular;

		await expect(client.plugins.call("org.example.plugin", "reports", { body: circular })).rejects.toThrow(ReelVaultValidationError);
		await expect(client.plugins.call("org.example.plugin", "reports", { body: { count: 10n } })).rejects.toThrow(ReelVaultValidationError);
		await expect(client.plugins.callRaw("org.example.plugin", "reports", { body: circular })).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);

		const circularMetadata = { title: "x", type: "movie" as const, releaseDate: "2020-01-01", self: circular };
		const bigIntPreferences: { theme?: "dark" | "light" | "system" } = { theme: "dark" };
		Reflect.set(bigIntPreferences, "theme", 10n);
		const circularDownload = { mediaFileId: "file-1", quality: "1080p" as const, extra: circular };

		for (const [attempt, method, url] of [
			[
				() => client.plugins.call("org.example.plugin", "reports", { body: circular }),
				"POST",
				`${BASE_URL}/ext/org.example.plugin/reports`,
			],
			[
				() => client.plugins.callRaw("org.example.plugin", "reports", { body: circular }),
				"POST",
				`${BASE_URL}/ext/org.example.plugin/reports`,
			],
			[() => client.metadata.create(circularMetadata), "POST", `${BASE_URL}/metadata`],
			[() => client.profiles.updatePreferences("p1", bigIntPreferences), "PATCH", `${BASE_URL}/me/profiles/p1/preferences`],
			[() => client.downloads.create(circularDownload), "POST", `${BASE_URL}/me/downloads`],
		] as const) {
			const failure = await attempt().then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "body", message: "Request body must be JSON-serializable" }]);
				expect(failure.method).toBe(method);
				expect(failure.url).toBe(url);
			}
		}
		expect(sent).toEqual([]);
	});
});

describe("path parameters", () => {
	test("a title history id encodes slash, space, question mark and hash as one segment", async () => {
		const { client, sent } = recordingClient();

		await client.me.listTitleHistory("meta/1 ?#2");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/title-history/meta%2F1%20%3F%232`, body: undefined }]);
	});

	test("a metadata id containing a slash stays one path segment", async () => {
		const { client, sent } = recordingClient();

		await client.metadata.get("a/b");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata/a%2Fb`, body: undefined }]);
	});

	test("a library id containing a slash stays one path segment", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.get("lib/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/libraries/lib%2F1`, body: undefined }]);
	});

	test("an admin user id containing a slash stays one path segment", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.get("u/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/users/u%2F1`, body: undefined }]);
	});

	test("an admin user read asks for its include fragments and keeps them in the type", async () => {
		const { client, sent } = recordingClient({ id: "u-1", profiles: [], sessions: { data: [] } });

		const result = await client.admin.users.get("u/1", { include: ["profiles", "sessions"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/users/u%2F1");
		expect(url.searchParams.getAll("include")).toEqual(["profiles", "sessions"]);
		expectTypeOf(result.profiles).toEqualTypeOf<AdminUserProfile[] | undefined>();
		expectTypeOf(result.sessions).toEqualTypeOf<AdminUserSessionsPage | undefined>();
	});
});
