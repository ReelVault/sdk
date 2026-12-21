import { describe, expect, expectTypeOf, test } from "bun:test";

import type { SidecarRebuildBody } from "../../common/admin-client-contracts";
import type { MetadataSplitBody } from "../../common/admin-merge-split";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin sidecar, trickplay and curation methods without a pin yet
 * (`listOrphanSidecars`, the curation findings/candidates/ignore/audit/decode-check calls
 * and the merge/split previews in `resource-routes.contracts.test.ts`; the single-file trickplay calls
 * in `contracts.test.ts`): a recording fetcher makes method, URL, query and body the
 * observable result.
 */

describe("admin trickplay bulk and storage", () => {
	test("many trickplay previews are deleted with the dryRun option in the body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.bulkDeleteTrickplay(["mf-1", "mf-2"], { dryRun: true });
		await client.admin.sidecars.bulkDeleteTrickplay(["mf-1"]);

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/trickplay/bulk-delete`, body: { ids: ["mf-1", "mf-2"], dryRun: true } },
			{ method: "POST", url: `${BASE_URL}/admin/trickplay/bulk-delete`, body: { ids: ["mf-1"] } },
		]);
	});

	test("trickplay stats, artifact stats and the derivatives summary are read from their routes", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.getTrickplayStats();
		await client.admin.sidecars.getArtifactStats();
		await client.admin.sidecars.getDerivativesSummary();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/admin/trickplay`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/admin/trickplay/artifacts`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/admin/derivatives`, body: undefined },
		]);
	});

	test("a trickplay storage migration and an orphan storage delete post their bodies verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.bulkMigrateTrickplayStorage({ to: "sidecar", libraryId: "lib-1", dryRun: true });
		await client.admin.sidecars.bulkDeleteOrphanTrickplayStorage({ dryRun: true, paths: ["/media/old/1.jpg"] });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/derivatives/trickplay/bulk-migrate`,
				body: { to: "sidecar", libraryId: "lib-1", dryRun: true },
			},
			{
				method: "POST",
				url: `${BASE_URL}/admin/derivatives/trickplay/orphans/bulk-delete`,
				body: { dryRun: true, paths: ["/media/old/1.jpg"] },
			},
		]);
	});

	test("generating every trickplay preview posts without a body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.bulkGenerateTrickplay();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/trickplay/bulk-generate`, body: undefined }]);
	});
});

describe("admin orphan sidecars and rebuild", () => {
	test("orphan sidecars are deleted and moved with their bodies verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.bulkDeleteOrphanSidecars({ libraryId: "lib-1", paths: ["/media/a.nfo"], confirm: true });
		await client.admin.sidecars.bulkMoveOrphanSidecars({ libraryId: "lib-1", paths: ["/media/a.nfo"], targetFolder: "/media/b" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/sidecars/orphans/bulk-delete`,
				body: { libraryId: "lib-1", paths: ["/media/a.nfo"], confirm: true },
			},
			{
				method: "POST",
				url: `${BASE_URL}/admin/sidecars/orphans/bulk-move`,
				body: { libraryId: "lib-1", paths: ["/media/a.nfo"], targetFolder: "/media/b" },
			},
		]);
	});

	test("orphan sidecars are exported over the raw transport with their query", async () => {
		const { client, sent } = recordingClient();

		const response = await client.admin.sidecars.exportOrphanSidecars({ type: "nfo", format: "csv" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/sidecars/orphans/export?type=nfo&format=csv`, body: undefined }]);
		expect(response).toBeInstanceOf(Response);
	});

	test("a sidecar rebuild applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.rebuildSidecars({ libraryId: "lib-1", noOverwrite: true });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/sidecars/rebuild`,
				body: { libraryId: "lib-1", noOverwrite: true, dryRun: false },
			},
		]);
		expectTypeOf<Parameters<typeof client.admin.sidecars.rebuildSidecars>[0]>().toEqualTypeOf<Omit<SidecarRebuildBody, "dryRun">>();
	});

	test("a sidecar rebuild preview forces dryRun true over the body", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.previewSidecarRebuild({ libraryId: "lib-1" });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/sidecars/rebuild`, body: { libraryId: "lib-1", dryRun: true } }]);
	});

	test("saving one title's sidecars builds the rebuild body without a dryRun", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.saveSidecars({ metadataId: "meta-1", noOverwrite: true });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/sidecars/rebuild`, body: { metadataIds: ["meta-1"], noOverwrite: true } },
		]);
	});
});

describe("admin curation bulk writes", () => {
	test("curation findings are matched and blocked with their bodies verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.bulkMatchCurationFindings({
			libraryId: "lib-1",
			metadataId: "meta-1",
			filePaths: ["/media/a.mkv"],
			dryRun: true,
		});
		await client.admin.sidecars.bulkBlockCurationPaths({ libraryId: "lib-1", paths: ["/media/b.mkv"], blocked: true });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/curation/findings/bulk-match`,
				body: { libraryId: "lib-1", metadataId: "meta-1", filePaths: ["/media/a.mkv"], dryRun: true },
			},
			{
				method: "POST",
				url: `${BASE_URL}/admin/curation/findings/bulk-block`,
				body: { libraryId: "lib-1", paths: ["/media/b.mkv"], blocked: true },
			},
		]);
	});

	test("a curation finding is imported with its body verbatim", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.importCurationFinding({ libraryId: "lib-1", filePath: "/media/a.mkv", title: "A Title" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/curation/import`,
				body: { libraryId: "lib-1", filePath: "/media/a.mkv", title: "A Title" },
			},
		]);
	});
});

describe("admin metadata split", () => {
	test("a metadata split applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient();

		await client.admin.sidecars.splitMetadata("meta/1", { mode: "folder", pathPrefix: "/library" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/metadata/meta%2F1/split`,
				body: { mode: "folder", pathPrefix: "/library", dryRun: false },
			},
		]);
		expectTypeOf<Parameters<typeof client.admin.sidecars.splitMetadata>[1]>().toEqualTypeOf<Omit<MetadataSplitBody, "dryRun">>();
	});
});
