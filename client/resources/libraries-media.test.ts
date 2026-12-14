import { describe, expect, expectTypeOf, test } from "bun:test";
import type { LibraryByIdResponse, LibraryDetail } from "@sdk/common/library.types";
import type { MediaFileScanBody } from "@sdk/common/media-file.types";
import type { MediaMarkerFilters, MediaMarkerListQuery } from "@sdk/common/media-markers";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";
import type { MarkerExportQuery } from "../index";

/** Transport contract of the libraries, media, collections and providers clients. */

describe("libraries client", () => {
	test("create sends the library body and fields to POST /libraries", async () => {
		const { client, sent } = recordingClient();
		const body = { name: "Movies", type: "movies" as const, paths: [{ path: "/media/movies" }] };

		await client.libraries.create(body, { fields: "id,name" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/libraries?fields=id%2Cname`,
				body: { name: "Movies", type: "movies", paths: [{ path: "/media/movies" }] },
			},
		]);
	});

	test("getById with siblings:true sends siblings=true, encodes the id and returns the full detail type", async () => {
		const { client, sent } = recordingClient();

		const detail = await client.libraries.getById("lib/1", { siblings: true });
		expectTypeOf(detail).toEqualTypeOf<LibraryDetail>();

		const plain = await client.libraries.getById("lib/1", { include: ["paths"] });
		expectTypeOf(plain).toEqualTypeOf<LibraryByIdResponse>();

		// A boolean-typed flag cannot prove the literal, so the return stays the plain by-id response.
		const flag = true as boolean;
		const widened = await client.libraries.getById("lib/1", { siblings: flag });
		expectTypeOf(widened).toEqualTypeOf<LibraryByIdResponse>();

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/libraries/lib%2F1?siblings=true`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/libraries/lib%2F1?include=paths`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/libraries/lib%2F1?siblings=true`, body: undefined },
		]);
	});

	test("update sends the patch body and fields to PATCH /libraries/:id", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.update("lib/1", { name: "Films" }, { fields: "id,name" });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/libraries/lib%2F1?fields=id%2Cname`, body: { name: "Films" } }]);
	});

	test("delete sends DELETE to the library route", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.delete("lib/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/libraries/lib%2F1`, body: undefined }]);
	});

	test("uploadImage sends the file as multipart field 'file' with PUT to the image route", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.uploadImage("lib/1", new Blob(["png"], { type: "image/png" }));

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("PUT");
		expect(sent[0]?.url).toBe(`${BASE_URL}/libraries/lib%2F1/image`);
		const body = sent[0]?.body;
		expect(body).toBeInstanceOf(FormData);
		const uploaded = (body as FormData).get("file");
		expect(uploaded).toBeInstanceOf(Blob);
		expect((uploaded as Blob).type).toBe("image/png");
	});

	test("removeImage sends DELETE to the image route", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.removeImage("lib/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/libraries/lib%2F1/image`, body: undefined }]);
	});

	test("scanAll sends POST to the bulk-scan route with no body", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.scanAll();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/libraries/bulk-scan`, body: undefined }]);
	});

	test("scanPath encodes both ids as single segments and posts to the path scan route", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.scanPath("lib/1", "path/2");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/libraries/lib%2F1/paths/path%2F2/scan`, body: undefined }]);
	});

	test("getIgnoredAssets sends GET to the sidecar-assets route", async () => {
		const { client, sent } = recordingClient();

		await client.libraries.getIgnoredAssets("lib/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/libraries/lib%2F1/sidecar-assets`, body: undefined }]);
	});
});

describe("media client", () => {
	test("getById encodes the id as one segment and repeats each include value", async () => {
		const { client, sent } = recordingClient();

		await client.media.getById("file/1", { fields: "id,fileName", include: ["streams", "state"] });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/media-files/file%2F1?fields=id%2CfileName&include=streams&include=state`, body: undefined },
		]);
	});

	test("getArtifacts sends GET to the artifacts route", async () => {
		const { client, sent } = recordingClient();

		await client.media.getArtifacts("file/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/media-files/file%2F1/artifacts`, body: undefined }]);
	});

	test("getMarkers sends GET to the file's markers route", async () => {
		const { client, sent } = recordingClient();

		await client.media.getMarkers("file/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/media-files/file%2F1/markers`, body: undefined }]);
	});

	test("deleteMarkers sends DELETE to the file's markers route", async () => {
		const { client, sent } = recordingClient();

		await client.media.deleteMarkers("file/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/media-files/file%2F1/markers`, body: undefined }]);
	});

	test("refresh sends POST with no body to the file's refresh route", async () => {
		const { client, sent } = recordingClient();

		await client.media.refresh("file/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/media-files/file%2F1/refresh`, body: undefined }]);
	});

	test("scan sends the duration to the verify route, null included", async () => {
		const { client, sent } = recordingClient();

		await client.media.scan("file/1", { durationSeconds: 30 });
		await client.media.scan("file-2", { durationSeconds: null });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/media-files/file%2F1/verify`, body: { durationSeconds: 30 } },
			{ method: "POST", url: `${BASE_URL}/media-files/file-2/verify`, body: { durationSeconds: null } },
		]);
	});

	test("refreshAll sends {all:true} to the bulk-refresh route", async () => {
		const { client, sent } = recordingClient();

		await client.media.refreshAll();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/media-files/bulk-refresh`, body: { all: true } }]);
	});

	test("update sends the patch body and fields to PATCH /media-files/:id", async () => {
		const { client, sent } = recordingClient();

		await client.media.update("file/1", { isEnabled: false }, { fields: "id,isEnabled" });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/media-files/file%2F1?fields=id%2CisEnabled`, body: { isEnabled: false } }]);
	});

	test("reassign sends the body and fields to the reassign route", async () => {
		const { client, sent } = recordingClient();
		const body = { targetMetadataId: "meta-1", seasonNumber: 1, episodeNumber: 2 };

		await client.media.reassign("file/1", body, { fields: "id" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/media-files/file%2F1/reassign?fields=id`,
				body: { targetMetadataId: "meta-1", seasonNumber: 1, episodeNumber: 2 },
			},
		]);
	});

	test("delete sends DELETE to the media file route", async () => {
		const { client, sent } = recordingClient();

		await client.media.delete("file/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/media-files/file%2F1`, body: undefined }]);
	});
});

describe("collections client", () => {
	test("getAll sends paging, fields, the name filter and sorting to GET /collections", async () => {
		const { client, sent } = recordingClient();

		await client.collections.getAll({ page: 1, limit: 10, fields: "id,name", name: "Fav", sortBy: "name", sortOrder: "asc" });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/collections");
		expect([...url.searchParams.entries()]).toEqual([
			["page", "1"],
			["limit", "10"],
			["fields", "id,name"],
			["name", "Fav"],
			["sortBy", "name"],
			["sortOrder", "asc"],
		]);
	});

	test("getById encodes the id as one segment and repeats each include value", async () => {
		const { client, sent } = recordingClient();

		await client.collections.getById("col/1", { fields: "id,name", include: ["providers", "metadataCount"] });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/collections/col%2F1?fields=id%2Cname&include=providers&include=metadataCount`, body: undefined },
		]);
	});
});

describe("providers client", () => {
	test("list sends GET to /providers", async () => {
		const { client, sent } = recordingClient();

		await client.providers.list();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/providers`, body: undefined }]);
	});

	test("lookup sends the typed query to GET /lookup/metadata", async () => {
		const { client, sent } = recordingClient();

		await client.providers.lookup({ type: "movie", q: "Blade Runner", year: 1982 });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/lookup/metadata?type=movie&q=Blade+Runner&year=1982`, body: undefined }]);
	});
});

describe("marker and scan query types", () => {
	test("the export alias is the shared filters, the list query adds paging and the scan body carries its seconds", () => {
		expectTypeOf<MarkerExportQuery>().toEqualTypeOf<MediaMarkerFilters>();
		expectTypeOf<MediaMarkerListQuery["page"]>().toEqualTypeOf<number | undefined>();
		expectTypeOf<MediaMarkerListQuery["limit"]>().toEqualTypeOf<number | undefined>();
		expectTypeOf<MediaFileScanBody["durationSeconds"]>().toEqualTypeOf<number | null | undefined>();
	});
});
