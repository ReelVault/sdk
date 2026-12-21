import { describe, expect, expectTypeOf, test } from "bun:test";

import type { MetadataState } from "@sdk/common/metadata-state";
import type { MetadataWithRelation } from "@sdk/common/metadata.types";

import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport and projection pins for the metadata methods without a pin yet
 * (`create` is pinned in metadata-create.test.ts, `getFacets` in
 * metadata-facets.test.ts, the image methods in metadata-images.test.ts,
 * `bulkDelete` in contracts.test.ts and `merge` in resource-routes.contracts.test.ts).
 */
describe("metadata write and read client", () => {
	test("list projects the core row and keeps the state fragment typed", async () => {
		const { client, sent } = recordingClient({ data: [{ id: "m-1" }], total: 1, page: 1, limit: 10, hasMore: false });

		const result = await client.metadata.list({ fields: "id", include: ["state"] });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata?fields=id&include=state`, body: undefined }]);
		expectTypeOf(result.data[0]?.id).toEqualTypeOf<string | undefined>();
		expectTypeOf(result.data[0]?.state).toEqualTypeOf<MetadataState | undefined>();
	});

	test("list has no facets parameter, which belongs to getFacets", async () => {
		const { client, sent } = recordingClient({ data: [] });

		// @ts-expect-error facets are counted by getFacets; the list route never reads them
		await client.metadata.list({ facets: ["genre"] });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata?facets=genre`, body: undefined }]);
	});

	test("get projects the core row and keeps the include fragments typed", async () => {
		const { client, sent } = recordingClient({ id: "m-1", title: "Solaris" });

		const result = await client.metadata.get("meta/1", { fields: "id,title", include: ["genres", "state"] });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/metadata/meta%2F1?fields=id%2Ctitle&include=genres&include=state`, body: undefined },
		]);
		expect(result.id).toBe("m-1");
		expectTypeOf(result.id).toEqualTypeOf<string>();
		// The fragments and the new-content call-outs ride in full after the projection.
		expectTypeOf(result.genres).toEqualTypeOf<MetadataWithRelation["genres"] | undefined>();
		expectTypeOf(result.state).toEqualTypeOf<MetadataState | undefined>();
		expectTypeOf(result.newContent).toEqualTypeOf<"title" | "episodes" | null>();
		expectTypeOf(result.latestMediaCreatedAt).toEqualTypeOf<string | null>();
	});

	test("update PATCHes the encoded title route with the body and the fields query", async () => {
		const { client, sent } = recordingClient({ id: "m-1", title: "Solaris" });
		const body = { title: "Solaris" };

		const result = await client.metadata.update("meta/1", body, { fields: "id,title" });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/metadata/meta%2F1?fields=id%2Ctitle`, body }]);
		expect(result.title).toBe("Solaris");
		expectTypeOf(result.newContent).toEqualTypeOf<"title" | "episodes" | null>();
	});

	test("rematch POSTs the encoded rematch route with the body and the fields query", async () => {
		const { client, sent } = recordingClient({ id: "m-1", title: "Solaris" });
		const body = { providerId: "tmdb", externalId: "ext-1", overwriteLocked: true };

		await client.metadata.rematch("meta/1", body, { fields: "id,title" });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/metadata/meta%2F1/rematch?fields=id%2Ctitle`, body }]);
	});

	test("refresh POSTs the scope to the encoded refresh route", async () => {
		const { client, sent } = recordingClient({ success: true, operationId: "op-1", status: "pending" });

		const result = await client.metadata.refresh("meta/1", { scope: "images" });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/metadata/meta%2F1/refresh`, body: { scope: "images" } }]);
		expect(result.operationId).toBe("op-1");
	});

	test("delete sends DELETE to the encoded title route", async () => {
		const { client, sent } = recordingClient();

		await client.metadata.delete("meta/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/metadata/meta%2F1`, body: undefined }]);
	});

	test("listSimilar sends fields, the state include and imageTypes, and keeps state and the call-outs typed", async () => {
		const { client, sent } = recordingClient({ data: [{ id: "m-2" }], total: 1, page: 1, limit: 10, hasMore: false });

		const result = await client.metadata.listSimilar("meta/1", { fields: "id,title", include: ["state"], imageTypes: "poster,backdrop" });

		expect(sent).toEqual([
			{
				method: "GET",
				url: `${BASE_URL}/metadata/meta%2F1/similar?fields=id%2Ctitle&include=state&imageTypes=poster%2Cbackdrop`,
				body: undefined,
			},
		]);
		expectTypeOf(result.data[0]?.state).toEqualTypeOf<MetadataState | undefined>();
		expectTypeOf(result.data[0]?.newContent).toEqualTypeOf<"title" | "episodes" | null | undefined>();
		expectTypeOf(result.data[0]?.latestMediaCreatedAt).toEqualTypeOf<string | null | undefined>();
	});

	test("the compat-only image refresh routes have no client method", () => {
		const { client } = recordingClient();

		// `refresh-images`/`bulk-refresh-images` exist only in the server's 1.6
		// compat layer; `refresh(id, { scope: "images" })` is the 1.7 route.
		expect("refreshImages" in client.metadata).toBe(false);
		expect("bulkRefreshImages" in client.metadata).toBe(false);
	});

	test("listSimilar accepts no include besides state", async () => {
		const { client, sent } = recordingClient({ data: [] });

		// @ts-expect-error the similar route validates include against state alone
		await client.metadata.listSimilar("meta-1", { include: ["genres"] });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata/meta-1/similar?include=genres`, body: undefined }]);
	});
});
