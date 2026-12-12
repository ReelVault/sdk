import { describe, expect, expectTypeOf, test } from "bun:test";
import type { MetadataWithRelation, RecommendationReason } from "@sdk/common";
import type { Fetcher } from "./core/types";
import { ReelVaultClient } from "./index";

/**
 * The discover lists return different shapes depending on `fields` and
 * `include`. These checks pin both the query the client sends and the type a
 * caller gets back.
 */

const ORIGIN = "http://reelvault.test";

function recordingClient() {
	const sent: string[] = [];
	const fetcher: Fetcher = (url) => {
		sent.push(String(url));

		return Promise.resolve(Response.json({ ok: true }));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("discover list projection", () => {
	test("sends the type, include and fields of a recommendation list as query values", async () => {
		const { client, sent } = recordingClient();

		await client.discover.listRecommendations({ limit: 5, type: "movie", include: ["reasons"], fields: "id,title" });

		const url = new URL(sent[0] ?? "");
		expect(url.pathname).toBe("/v1/discover/recommendations");
		expect(url.searchParams.get("type")).toBe("movie");
		expect(url.searchParams.get("include")).toBe("reasons");
		expect(url.searchParams.get("fields")).toBe("id,title");
		expect(url.searchParams.get("limit")).toBe("5");
	});

	test("infers selected fields in the rows of a list", async () => {
		const { client } = recordingClient();

		const trending = await client.discover.listTrending({ fields: "id,title" });

		expectTypeOf(trending.data).toEqualTypeOf<Array<{ id: string; title: string }>>();
		expectTypeOf(trending.reasons).toEqualTypeOf<RecommendationReason[] | undefined>();
	});

	test("returns full metadata rows when no projection is requested", async () => {
		const { client } = recordingClient();

		const recent = await client.discover.listRecentlyAdded();

		expectTypeOf(recent.data).toEqualTypeOf<MetadataWithRelation[]>();
	});
});
