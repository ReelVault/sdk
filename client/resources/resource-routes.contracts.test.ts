import { describe, expect, test } from "bun:test";

import { binaryClient, type SentRequest } from "../../tests/helpers/recording-client";
import type { Fetcher } from "../core/types";
import { ReelVaultClient, ReelVaultError, TimeoutError } from "../index";

/**
 * Contract tests for the resource routes. A recording fetcher makes
 * the request the observable result: the transport validates nothing, so URL,
 * query, body and response parsing are all asserted here.
 */

const ORIGIN = "http://reelvault.test";
const BASE_URL = `${ORIGIN}/v1`;

function recordingClient(response: unknown, status = 200): { client: ReelVaultClient; sent: SentRequest[] } {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({
			method: options.method ?? "GET",
			url,
			body: typeof options.body === "string" ? JSON.parse(options.body) : (options.body ?? undefined),
		});

		return Promise.resolve(
			new Response(typeof response === "string" ? response : JSON.stringify(response), {
				status,
				headers: { "content-type": typeof response === "string" ? "text/plain" : "application/json" },
			}),
		);
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("discover and catalog routes", () => {
	test("upcoming serializes its date and paging query and keeps the page fields", async () => {
		const result = {
			data: [{ id: "movie-1", type: "movie", title: "Solaris" }],
			page: 2,
			limit: 20,
			total: 40,
			totalPages: 2,
			hasMore: false,
		};
		const { client, sent } = recordingClient(result);

		const page = await client.discover.listUpcoming({ from: "2026-11-01", to: "2026-11-30", type: "movie", page: 2, limit: 20 });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/calendar?from=2026-11-01&to=2026-11-30&type=movie&page=2&limit=20`, body: undefined },
		]);
		expect(page.total).toBe(40);
		expect(page.data[0]?.title).toBe("Solaris");
	});

	test("random sends false unwatched instead of dropping it", async () => {
		const { client, sent } = recordingClient({ id: "ep-1", reason: "random", source: "library" });

		await client.discover.getRandom({ unwatched: false, libraryId: "lib-1" });

		expect(sent[0]?.url).toBe(`${BASE_URL}/discover/random?unwatched=false&libraryId=lib-1`);
	});

	test("catalog filter options are returned as the shared contract shape", async () => {
		const { client, sent } = recordingClient({ genres: [], libraries: [], updatedAt: "2026-11-29T00:00:00.000Z" });

		const options = await client.catalog.getFilterOptions();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata/filter-options`, body: undefined }]);
		expect(options.updatedAt).toBe("2026-11-29T00:00:00.000Z");
		expect(options.genres).toEqual([]);
	});
});

describe("metadata and media-file routes", () => {
	test("up-next encodes the metadata id and sends the limit", async () => {
		const { client, sent } = recordingClient({ data: [{ episodeId: "ep-2", reason: "unwatched" }] });

		const result = await client.me.getSeriesUpNext("meta/1", { limit: 4 });

		expect(sent[0]?.url).toBe(`${BASE_URL}/me/series/meta%2F1/up-next?limit=4`);
		expect(result.data[0]?.reason).toBe("unwatched");
	});

	test("episode neighbors encode the episode id", async () => {
		const { client, sent } = recordingClient({ metadataId: "meta-1", episodeId: "ep/2", previous: null, next: null });

		await client.episodes.getNeighbors("ep/2");

		expect(sent[0]?.url).toBe(`${BASE_URL}/episodes/ep%2F2/neighbors`);
	});

	test("chapters deserialize the container chapter list", async () => {
		const { client } = recordingClient([{ id: "ch-1", title: null, startSeconds: 1.5, endSeconds: 10, index: 0 }]);

		const chapters = await client.media.listChapters("file-1");

		expect(chapters[0]?.endSeconds).toBe(10);
		expect(chapters[0]?.title).toBeNull();
	});

	test("marker export downloads raw NDJSON with its filters", async () => {
		const { client, sent } = binaryClient(new TextEncoder().encode("intro\n"), "application/x-ndjson");

		const response = await client.media.exportMarkers({ type: "intro", q: "pilot" });

		expect(sent[0]?.url).toBe(`${BASE_URL}/markers/export?type=intro&q=pilot`);
		expect(response.headers.get("content-type")).toBe("application/x-ndjson");
		expect(await response.text()).toBe("intro\n");
	});

	test("an artifact is returned as the raw response, whatever its content type", async () => {
		const json = binaryClient(new TextEncoder().encode('{"peaks":[0.1,0.2]}'), "application/json");

		const jsonResponse = await json.client.media.getArtifact("file-1", "art-1");

		expect(jsonResponse).toBeInstanceOf(Response);
		expect(json.sent[0]?.url).toBe(`${BASE_URL}/media-files/file-1/artifacts/art-1`);
		expect(jsonResponse.headers.get("content-type")).toBe("application/json");
		// The body is untouched: a JSON artifact is not parsed into an object.
		expect(await jsonResponse.text()).toBe('{"peaks":[0.1,0.2]}');

		const vtt = binaryClient(new TextEncoder().encode("WEBVTT\n\n00:00.000 --> 00:01.000\nthumb.jpg\n"), "text/vtt");

		const vttResponse = await vtt.client.media.getArtifact("file-1", "art-2");

		expect(vttResponse).toBeInstanceOf(Response);
		expect(vttResponse.headers.get("content-type")).toBe("text/vtt");
		expect(await vttResponse.text()).toBe("WEBVTT\n\n00:00.000 --> 00:01.000\nthumb.jpg\n");
	});

	test("a failed artifact fetch keeps the structured error", async () => {
		const { client } = recordingClient({ statusCode: 404, code: "media_file.not_found", message: "No such artifact" }, 404);

		const pending = client.media.getArtifact("file-1", "missing");

		await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
		await expect(pending).rejects.toMatchObject({ status: 404, code: "media_file.not_found" });
	});

	test("a playlist and a segment are returned as raw responses with their headers", async () => {
		const manifest = "#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:4.0,\nsegments/seg-1.ts\n#EXT-X-ENDLIST\n";
		const playlist = binaryClient(new TextEncoder().encode(manifest), "application/x-mpegURL");

		const playlistResponse = await playlist.client.playbackSessions.getPlaylist("session-1");

		expect(playlistResponse).toBeInstanceOf(Response);
		expect(playlist.sent[0]?.url).toBe(`${BASE_URL}/playback-sessions/session-1/playlist`);
		expect(playlistResponse.headers.get("content-type")).toBe("application/x-mpegURL");
		expect(await playlistResponse.text()).toBe(manifest);

		const bytes = new Uint8Array([71, 64, 17, 16, 0, 1]);
		const segment = binaryClient(bytes, "video/mp2t");

		const segmentResponse = await segment.client.playbackSessions.getSegment("session-1", "seg-1.ts");

		expect(segmentResponse).toBeInstanceOf(Response);
		expect(segment.sent[0]?.url).toBe(`${BASE_URL}/playback-sessions/session-1/segments/seg-1.ts`);
		expect(segmentResponse.headers.get("content-type")).toBe("video/mp2t");
		expect(new Uint8Array(await segmentResponse.arrayBuffer())).toEqual(bytes);
	});

	test("a failed playlist fetch keeps the structured error", async () => {
		const { client } = recordingClient({ statusCode: 404, code: "playback_session.not_found" }, 404);

		const pending = client.playbackSessions.getPlaylist("missing");

		await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
		await expect(pending).rejects.toMatchObject({ status: 404, code: "playback_session.not_found" });
	});

	test("updateMarkers sends a marker whose end is not after its start; the server owns the range rule", async () => {
		const { client, sent } = recordingClient([]);
		const markers = [{ type: "intro", startSeconds: 30, endSeconds: 10 } as const];

		await expect(client.media.updateMarkers("file-1", markers)).resolves.toEqual([]);
		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/media-files/file-1/markers`, body: { markers } }]);
	});

	test("provider linking and the all-markers list use the 1.7 routes", async () => {
		const { client, sent } = recordingClient({ data: [], page: 1, limit: 20, total: 0, totalPages: 0, hasMore: false });

		await client.metadata.linkProvider("meta/1", { providerId: "prov-1", externalId: "ext-1" });
		await client.media.listMarkers({ type: "intro", page: 2, limit: 5 });

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`POST ${BASE_URL}/metadata/meta%2F1/provider-links`,
			`GET ${BASE_URL}/markers?type=intro&page=2&limit=5`,
		]);
		expect(sent[0]?.body).toEqual({ providerId: "prov-1", externalId: "ext-1" });
	});
});

describe("profile preference routes", () => {
	test("series preferences PATCH sends only the changed fields with an encoded id", async () => {
		const dto = {
			metadataId: "meta/1",
			specialsPolicy: "separate",
			specialsCount: 0,
			order: { metadataId: "meta/1", mode: "manual", episodeIds: ["ep-2", "ep-1"], manualEpisodeIds: ["ep-2", "ep-1"] },
			subtitleDelayMs: 0,
		};
		const { client, sent } = recordingClient(dto);

		const result = await client.me.updateSeriesPreferences("meta/1", { order: { mode: "manual", episodeIds: ["ep-2", "ep-1"] } });

		expect(sent).toEqual([
			{
				method: "PATCH",
				url: `${BASE_URL}/me/series/meta%2F1/preferences`,
				body: { order: { mode: "manual", episodeIds: ["ep-2", "ep-1"] } },
			},
		]);
		expect(result.order.manualEpisodeIds).toEqual(["ep-2", "ep-1"]);
	});

	test("media-file preferences PATCH with a null delay removes the file override", async () => {
		const { client, sent } = recordingClient({ mediaFileId: "file-1", subtitleDelayMs: 250 });

		const result = await client.me.updateMediaFilePreferences("file-1", { subtitleDelayMs: 250 });
		await client.me.updateMediaFilePreferences("file-1", { subtitleDelayMs: null });

		expect(sent).toEqual([
			{ method: "PATCH", url: `${BASE_URL}/me/media-files/file-1/preferences`, body: { subtitleDelayMs: 250 } },
			{ method: "PATCH", url: `${BASE_URL}/me/media-files/file-1/preferences`, body: { subtitleDelayMs: null } },
		]);
		expect(result.subtitleDelayMs).toBe(250);
	});

	test("next-up rules are read from the profile-scoped path and a rejection is a series preference patch", async () => {
		const { client, sent } = recordingClient({ rejectedSeriesIds: [], maxAgeDays: null, rewatchSeriesIds: [] });

		await client.me.getNextUpRules();
		await client.me.updateSeriesPreferences("meta/1", { nextUp: { rejected: true } });

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/me/next-up/rules`,
			`PATCH ${BASE_URL}/me/series/meta%2F1/preferences`,
		]);
		expect(sent[1]?.body).toEqual({ nextUp: { rejected: true } });
	});
});

describe("download routes", () => {
	test("bulkCancel sends the job ids in the body", async () => {
		const { client, sent } = recordingClient({
			dryRun: false,
			summary: { ok: 1, failed: 0, skipped: 0 },
			results: [{ id: "job-1", status: "ok" }],
		});

		const result = await client.downloads.bulkCancel(["job-1"]);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/downloads/bulk-cancel`, body: { ids: ["job-1"] } }]);
		expect(result.results[0]?.status).toBe("ok");
	});

	test("smart plan reads the plan route and pin sends a bounded body", async () => {
		const { client, sent } = recordingClient({ metadataId: "meta-1", total: 10, downloaded: 2, remaining: 8, progress: "20%", queue: [] });

		await client.downloads.getSmartPlan({ metadataId: "meta/1", count: 5 });
		await client.downloads.pin("job/1", true);

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/me/downloads/plan?metadataId=meta%2F1&count=5`,
			`PUT ${BASE_URL}/me/downloads/job%2F1/pin`,
		]);
		expect(sent[0]?.body).toBeUndefined();
		expect(sent[1]?.body).toEqual({ pinned: true });
	});

	test("finished download file is returned as a raw response", async () => {
		const bytes = new Uint8Array([0x00, 0xff, 0x41]);
		const { client, sent } = binaryClient(bytes, "video/mp4");

		const response = await client.downloads.getFile("job-1");

		expect(sent[0]?.url).toBe(`${BASE_URL}/me/downloads/job-1/file`);
		expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([0, 255, 65]);
	});
});

describe("admin routes", () => {
	test("announcement patch sends the shared contract body", async () => {
		const dto = { id: "a-1", title: "News", message: "Hello", level: "info", active: true, updatedAt: "2026-11-29T00:00:00.000Z" };
		const { client, sent } = recordingClient(dto);

		await client.admin.settings.updateAnnouncement({ link: null });

		expect(sent).toEqual([{ method: "PUT", url: `${BASE_URL}/admin/announcement`, body: { link: null } }]);
	});

	test("audit export forwards its filters and keeps the download body", async () => {
		const { client, sent } = binaryClient(new TextEncoder().encode("id,action\n"), "text/csv");

		const response = await client.admin.logs.exportAudit({ action: "delete", format: "csv", from: "2026-11-01" });

		expect(sent[0]?.url).toBe(`${BASE_URL}/admin/audit/export?action=delete&format=csv&from=2026-11-01`);
		expect(await response.text()).toBe("id,action\n");
	});

	test("restore preview sends path remaps and reports the parsed plan", async () => {
		const { client, sent } = recordingClient({ fileName: "backup.sqlite", manifestStatus: "valid", blockedByStreams: false });

		const preview = await client.admin.database.previewRestore({
			fileName: "backup.sqlite",
			pathRemap: [{ from: "/old", to: "/new" }],
		});

		expect(sent[0]?.body).toEqual({ fileName: "backup.sqlite", pathRemap: [{ from: "/old", to: "/new" }], dryRun: true });
		expect(preview.manifestStatus).toBe("valid");
		expect(preview.blockedByStreams).toBe(false);
	});

	test("backup target ids are encoded in test and run paths", async () => {
		const { client, sent } = recordingClient({ id: "nas/1", ok: true, code: null, fileName: null });

		await client.admin.database.testBackupTarget("nas/1");
		await client.admin.database.runBackupTarget("nas/1");

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`POST ${BASE_URL}/admin/backup-targets/nas%2F1/test`,
			`POST ${BASE_URL}/admin/backup-targets/nas%2F1/run`,
		]);
	});

	test("curation findings, sidecars and worker jobs reach their scoped paths", async () => {
		const { client, sent } = recordingClient({ data: [], page: 1, limit: 20, total: 0, totalPages: 0, hasMore: false });

		await client.admin.sidecars.listCurationFindings({ status: "active", blocked: false });
		await client.admin.sidecars.listCurationCandidates({ libraryId: "lib-1", filePath: "/media/a b.mkv" });
		await client.admin.sidecars.listOrphanSidecars({ type: "nfo" });
		await client.admin.workers.getJob("job/1");

		expect(sent.map((request) => request.url)).toEqual([
			`${BASE_URL}/admin/curation/findings?status=active&blocked=false`,
			`${BASE_URL}/admin/curation/findings/candidates?libraryId=lib-1&filePath=%2Fmedia%2Fa+b.mkv`,
			`${BASE_URL}/admin/sidecars/orphans?type=nfo`,
			`${BASE_URL}/admin/jobs/job%2F1`,
		]);
	});

	test("curation runs and ignores post to the curation paths", async () => {
		const { client, sent } = recordingClient({ success: true, operationId: "op-1", status: "pending" });

		await client.admin.sidecars.runCurationAudit();
		await client.admin.sidecars.runCurationDecodeCheck({ libraryIds: ["lib-1"] });
		await client.admin.sidecars.bulkIgnoreCurationFindings({
			libraryId: "lib-1",
			source: "audit",
			filePaths: ["/media/a.mkv"],
			ignored: true,
		});

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`POST ${BASE_URL}/admin/curation/audit`,
			`POST ${BASE_URL}/admin/curation/decode-check`,
			`POST ${BASE_URL}/admin/curation/findings/bulk-ignore`,
		]);
	});

	test("metadata merge and split previews and applies use the 1.7 routes", async () => {
		const { client, sent } = recordingClient({ dryRun: true, targetId: "meta-1", sourceIds: ["meta-2"], summary: "ok" });

		await client.admin.sidecars.previewMetadataMerge("meta/1", { sourceIds: ["meta-2"] });
		await client.admin.sidecars.previewMetadataSplit("meta/1", { mode: "folder", pathPrefix: "/library" });
		await client.admin.sidecars.mergeMetadata("meta/1", { sourceIds: ["meta-2"] });
		await client.admin.sidecars.splitMetadata("meta/1", { mode: "folder", pathPrefix: "/library" });

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`POST ${BASE_URL}/metadata/meta%2F1/merge`,
			`POST ${BASE_URL}/metadata/meta%2F1/split`,
			`POST ${BASE_URL}/metadata/meta%2F1/merge`,
			`POST ${BASE_URL}/metadata/meta%2F1/split`,
		]);
		expect(sent[0]?.body).toEqual({ sourceIds: ["meta-2"], dryRun: true });
		expect(sent[1]?.body).toEqual({ mode: "folder", pathPrefix: "/library", dryRun: true });
		expect(sent[2]?.body).toEqual({ sourceIds: ["meta-2"] });
		expect(sent[3]?.body).toEqual({ mode: "folder", pathPrefix: "/library", dryRun: false });
	});

	test("metadata.merge sends the single source as sourceIds on the merge route", async () => {
		const { client, sent } = recordingClient({ applied: true, targetId: "meta-1", sourceIds: ["meta-2"] });

		await client.metadata.merge("meta/1", "meta-2");

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([`POST ${BASE_URL}/metadata/meta%2F1/merge`]);
		expect(sent[0]?.body).toEqual({ sourceIds: ["meta-2"] });
	});

	test("trickplay, profile policies, providers and collections use the 1.7 routes", async () => {
		const { client, sent } = recordingClient({});

		await client.admin.sidecars.deleteTrickplay("file/1");
		await client.admin.sidecars.generateTrickplay("file/1");
		await client.admin.users.listProfilePolicies();
		await client.admin.users.createProfilePolicy({ name: "Kids" });
		await client.admin.users.updateProfilePolicy("pol/1", { name: "Teens" });
		await client.admin.users.deleteProfilePolicy("pol/1");
		await client.admin.users.listProfilePolicyRules();
		await client.admin.users.listProfilePolicyTemplates();
		await client.admin.users.getContentRatings();
		await client.admin.settings.listProviderConfigurations();
		await client.admin.settings.updateProviderConfiguration("prov/1", { enabled: false });
		await client.admin.settings.reorderProviderConfigurations(["prov-1", "prov-2"]);
		await client.collections.update("col/1", { name: "Favorites" });
		await client.collections.updateOrder("col/1", ["meta-1", "meta-2"]);

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`DELETE ${BASE_URL}/media-files/file%2F1/trickplay`,
			`POST ${BASE_URL}/media-files/file%2F1/trickplay`,
			`GET ${BASE_URL}/profile-policies`,
			`POST ${BASE_URL}/profile-policies`,
			`PATCH ${BASE_URL}/profile-policies/pol%2F1`,
			`DELETE ${BASE_URL}/profile-policies/pol%2F1`,
			`GET ${BASE_URL}/profile-policies/rules`,
			`GET ${BASE_URL}/profile-policies/templates`,
			`GET ${BASE_URL}/profile-policies/ratings`,
			`GET ${BASE_URL}/providers`,
			`PATCH ${BASE_URL}/providers/prov%2F1`,
			`PUT ${BASE_URL}/providers/order`,
			`PATCH ${BASE_URL}/collections/col%2F1`,
			`PUT ${BASE_URL}/collections/col%2F1/order`,
		]);
		expect(sent[10]?.body).toEqual({ enabled: false });
		expect(sent[13]?.body).toEqual({ metadataIds: ["meta-1", "meta-2"] });
	});

	test("diagnostics and log bundle stay raw binary responses", async () => {
		const { client, sent } = binaryClient(new Uint8Array([0x50, 0x4b]));

		const diagnostics = await client.admin.logs.getDiagnostics();
		const bundle = await client.admin.logs.downloadBundle();

		expect(sent.map((request) => request.url)).toEqual([`${BASE_URL}/admin/system/diagnostics`, `${BASE_URL}/admin/log-files/bundle`]);
		expect([...new Uint8Array(await diagnostics.arrayBuffer())]).toEqual([80, 75]);
		expect([...new Uint8Array(await bundle.arrayBuffer())]).toEqual([80, 75]);
	});
});

describe("admin orphan purge", () => {
	test("a queued purge returns the operation from the 202 response", async () => {
		const queued = { success: true, operationId: "op-1", status: "pending" } as const;
		const { client, sent } = recordingClient(queued, 202);

		const result = await client.admin.sidecars.deleteOrphanMetadata();

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/metadata/orphans`, body: undefined }]);
		expect(result).toEqual(queued);
	});
});

describe("auth and plugin routes", () => {
	test("sign-in providers are public and plugin login sends the username body", async () => {
		const { client, sent } = recordingClient({ token: "t-1", user: { id: "u-1" }, redirect: false });

		await client.auth.listPluginProviders();
		await client.auth.loginWithPluginProvider("oidc/1", { username: "ada", password: "secret" });

		expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
			`GET ${BASE_URL}/auth/providers`,
			`POST ${BASE_URL}/auth/providers/oidc%2F1/login`,
		]);
		expect(sent[1]?.body).toEqual({ username: "ada", password: "secret" });
	});

	test("plugin root dispatch encodes the plugin id and carries query values", async () => {
		const { client, sent } = recordingClient({ ok: true });

		const result = await client.plugins.dispatch<{ ok: boolean }>("org.example/app", { query: { view: "grid" } });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/ext/org.example%2Fapp?view=grid`, body: undefined }]);
		expect(result.ok).toBe(true);
	});

	test("call dispatches every method with its query and serialized body", async () => {
		const { client, sent } = recordingClient({ ok: true });

		await client.plugins.call("p-1", "things", { method: "GET", query: { view: "grid" } });
		await client.plugins.call("p-1", "things", { method: "POST", body: { name: "alpha" } });
		await client.plugins.call("p-1", "things/1", { method: "PUT", body: { name: "beta" } });
		await client.plugins.call("p-1", "things/1", { method: "PATCH", body: { name: "gamma" } });
		await client.plugins.call("p-1", "things/1", { method: "DELETE", body: { reason: "done" } });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/ext/p-1/things?view=grid`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/ext/p-1/things`, body: { name: "alpha" } },
			{ method: "PUT", url: `${BASE_URL}/ext/p-1/things/1`, body: { name: "beta" } },
			{ method: "PATCH", url: `${BASE_URL}/ext/p-1/things/1`, body: { name: "gamma" } },
			{ method: "DELETE", url: `${BASE_URL}/ext/p-1/things/1`, body: { reason: "done" } },
		]);
	});

	test("call infers POST from a body and GET without one", async () => {
		const { client, sent } = recordingClient({ ok: true });

		await client.plugins.call("p-1", "things", { body: { name: "alpha" } });
		await client.plugins.call("p-1", "things");

		expect(sent.map((request) => request.method)).toEqual(["POST", "GET"]);
		expect(sent[0]?.body).toEqual({ name: "alpha" });
	});

	test("dispatch infers POST from a body and GET without one, like call", async () => {
		const { client, sent } = recordingClient({ ok: true });

		await client.plugins.dispatch("p-1", { body: { name: "alpha" } });
		await client.plugins.dispatch("p-1");

		expect(sent.map((request) => request.method)).toEqual(["POST", "GET"]);
		expect(sent[0]?.body).toEqual({ name: "alpha" });
		expect(sent[1]?.body).toBeUndefined();
	});

	test("call and dispatch infer POST from a falsy body, which is still a present body", async () => {
		const sent: Array<{ method: string; body: BodyInit | undefined }> = [];
		const fetcher: Fetcher = (_url, options) => {
			sent.push({ method: options.method ?? "GET", body: options.body ?? undefined });

			return Promise.resolve(Response.json({ ok: true }));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });
		const falsyBodies: Array<[unknown, string]> = [
			[0, "0"],
			[false, "false"],
			["", ""],
			[null, "null"],
		];

		for (const [body] of falsyBodies) {
			await client.plugins.call("p-1", "things", { body });
			await client.plugins.dispatch("p-1", { body });
		}
		await client.plugins.call("p-1", "things");
		await client.plugins.dispatch("p-1");

		expect(sent).toEqual([
			...falsyBodies.flatMap(([, serialized]) => [
				{ method: "POST", body: serialized },
				{ method: "POST", body: serialized },
			]),
			{ method: "GET", body: undefined },
			{ method: "GET", body: undefined },
		]);
	});

	test("dispatch dispatches every method and defaults to GET", async () => {
		const { client, sent } = recordingClient({ ok: true });

		await client.plugins.dispatch("p-1", { query: { view: "grid" } });
		await client.plugins.dispatch("p-1", { method: "POST", body: { name: "alpha" } });
		await client.plugins.dispatch("p-1", { method: "PUT", body: { name: "beta" } });
		await client.plugins.dispatch("p-1", { method: "PATCH", body: { name: "gamma" } });
		await client.plugins.dispatch("p-1", { method: "DELETE", body: { reason: "done" } });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/ext/p-1?view=grid`, body: undefined },
			{ method: "POST", url: `${BASE_URL}/ext/p-1`, body: { name: "alpha" } },
			{ method: "PUT", url: `${BASE_URL}/ext/p-1`, body: { name: "beta" } },
			{ method: "PATCH", url: `${BASE_URL}/ext/p-1`, body: { name: "gamma" } },
			{ method: "DELETE", url: `${BASE_URL}/ext/p-1`, body: { reason: "done" } },
		]);
	});

	test("callRaw passes a binary body untouched and forwards headers", async () => {
		const bytes = new Uint8Array([137, 80, 78, 71]);
		const seen: Array<{ body: BodyInit | null | undefined; headers: HeadersInit | undefined }> = [];
		const fetcher: Fetcher = (_url, options) => {
			seen.push({ body: options.body, headers: options.headers });

			return Promise.resolve(new Response(bytes, { headers: { "content-type": "image/png" } }));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		const response = await client.plugins.callRaw("p-1", "image.png", {
			method: "POST",
			body: bytes,
			headers: { "X-Plugin-Token": "tok-1" },
		});

		expect(response).toBeInstanceOf(Response);
		expect(seen[0]?.body).toBe(bytes);
		expect(new Headers(seen[0]?.headers).get("x-plugin-token")).toBe("tok-1");
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
	});

	test("callRaw infers POST from a body and GET without one, like call and dispatch", async () => {
		const bytes = new Uint8Array([137, 80, 78, 71]);
		const sent: Array<{ method: string; body: BodyInit | undefined }> = [];
		const fetcher: Fetcher = (_url, options) => {
			sent.push({ method: options.method ?? "GET", body: options.body ?? undefined });

			return Promise.resolve(new Response(bytes));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		await client.plugins.callRaw("p-1", "things", { body: bytes });
		await client.plugins.callRaw("p-1", "things", { body: 0 });
		await client.plugins.callRaw("p-1", "things");
		await client.plugins.callRaw("p-1", "things", { method: "PUT", body: { name: "alpha" } });

		expect(sent.map((request) => request.method)).toEqual(["POST", "POST", "GET", "PUT"]);
		expect(sent[0]?.body).toBe(bytes);
		expect(sent[1]?.body).toBe("0");
		expect(sent[2]?.body).toBeUndefined();
		expect(sent[3]?.body).toBe('{"name":"alpha"}');
	});

	test("dispatch options reach the transport: a pre-aborted signal sends nothing and timeoutMs bounds the call", async () => {
		const aborted = recordingClient({ ok: true });
		const controller = new AbortController();
		controller.abort(new Error("caller gave up"));

		await expect(aborted.client.plugins.call("p-1", "things", { signal: controller.signal })).rejects.toThrow("caller gave up");
		await expect(aborted.client.plugins.dispatch("p-1", { signal: controller.signal })).rejects.toThrow("caller gave up");
		await expect(aborted.client.plugins.callRaw("p-1", "things", { signal: controller.signal })).rejects.toThrow("caller gave up");
		expect(aborted.sent).toHaveLength(0);

		const slow = new ReelVaultClient({
			baseUrl: ORIGIN,
			fetcher: () =>
				new Promise<Response>((resolve) => {
					setTimeout(() => resolve(Response.json({ ok: true })), 60);
				}),
		});

		await expect(slow.plugins.call("p-1", "things", { timeoutMs: 5 })).rejects.toBeInstanceOf(TimeoutError);
		await expect(slow.plugins.dispatch("p-1", { timeoutMs: 5 })).rejects.toBeInstanceOf(TimeoutError);
	});

	test("the plugin UI manifest is read from its own route", async () => {
		const { client, sent } = recordingClient({ plugins: [] });

		await client.plugins.getUiManifest();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/plugins/ui/manifest`, body: undefined }]);
	});

	test("plugin UI assets are returned as raw responses", async () => {
		const { client, sent } = binaryClient(new TextEncoder().encode("export default {}"), "application/javascript");

		const response = await client.plugins.getUiAsset("org.example/app", "dist/index.js");

		expect(sent[0]?.url).toBe(`${BASE_URL}/plugins/ui/org.example%2Fapp/dist/index.js`);
		expect(response.headers.get("content-type")).toBe("application/javascript");
	});

	test("plugin paths that escape the namespace are rejected before a request", async () => {
		const { client, sent } = recordingClient({});

		await expect(client.plugins.getUiAsset("p-1", "../config.json")).rejects.toThrow("Plugin path must be relative");
		expect(sent).toHaveLength(0);
	});

	test("percent-encoded dot segments and separators are rejected before a request", async () => {
		const { client, sent } = recordingClient({});

		// `.%2e%2e` decodes to `...` — dots inside a segment, not a dot segment — so it passes (see plugins-client.test.ts).
		for (const path of ["%2e%2e/config.json", "%2e./admin", "%2e%2e%2fadmin", "dist%5csecret.js", "%zz/config.json"]) {
			await expect(client.plugins.call("p-1", path)).rejects.toThrow("Plugin path must be relative");
			await expect(client.plugins.getUiAsset("p-1", path)).rejects.toThrow("Plugin path must be relative");
		}
		expect(sent).toHaveLength(0);
	});

	test("a plugin asset path with dots in the file name passes the guard unchanged", async () => {
		const { client, sent } = binaryClient(new TextEncoder().encode("export default {}"), "application/javascript");

		const response = await client.plugins.getUiAsset("org.example/app", "dist/app.min.js");

		expect(sent[0]?.url).toBe(`${BASE_URL}/plugins/ui/org.example%2Fapp/dist/app.min.js`);
		expect(response.headers.get("content-type")).toBe("application/javascript");
	});
});

describe("live playback switch", () => {
	test("switch encodes the session id and sends the requested tracks", async () => {
		const { client, sent } = recordingClient({ operationId: "op-1", mode: "transcode", sessionId: "session-2" });

		const result = await client.playbackSessions.switchSession("session/1", { qualityProfile: "wan", subtitleId: null });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/playback-sessions/session%2F1/switch`,
				body: { qualityProfile: "wan", subtitleId: null },
			},
		]);
		expect(result.mode).toBe("transcode");
	});
});

describe("error passthrough", () => {
	test("a failed write keeps status, code, method and url", async () => {
		const { client } = recordingClient({ statusCode: 422, code: "announcement.invalid", message: "Invalid level" }, 422);

		const pending = client.admin.settings.updateAnnouncement({ title: "News", message: "Hello", level: "critical", active: true });

		await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
		await expect(pending).rejects.toMatchObject({
			status: 422,
			code: "announcement.invalid",
			method: "PUT",
			url: `${BASE_URL}/admin/announcement`,
		});
	});

	test("a failed binary download rejects with the same structured error", async () => {
		const { client } = recordingClient({ statusCode: 403, code: "logs.forbidden", message: "Admin only" }, 403);

		const pending = client.admin.logs.downloadBundle();

		await expect(pending).rejects.toMatchObject({
			status: 403,
			code: "logs.forbidden",
			method: "GET",
			url: `${BASE_URL}/admin/log-files/bundle`,
		});
	});
});
