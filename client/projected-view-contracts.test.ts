import { describe, expect, expectTypeOf, test } from "bun:test";

import type { MetadataListItem, RecommendationReason } from "@sdk/common";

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

	test("returns core list rows when no projection is requested", async () => {
		const { client } = recordingClient();

		const recent = await client.discover.listRecentlyAdded();

		expectTypeOf(recent.data).toEqualTypeOf<MetadataListItem[]>();
	});

	test("sends imageTypes on every discover list", async () => {
		const { client, sent } = recordingClient();

		await client.discover.listRecommendations({ imageTypes: "poster" });
		await client.discover.listTrending({ imageTypes: "poster" });
		await client.discover.listRecentlyAdded({ imageTypes: "poster" });

		expect(
			sent.map((value) => {
				const url = new URL(value);

				return [url.pathname, url.searchParams.get("imageTypes")];
			}),
		).toEqual([
			["/v1/discover/recommendations", "poster"],
			["/v1/discover/trending", "poster"],
			["/v1/discover/recently-added", "poster"],
		]);
	});

	test("sends the window, include, fields and limit of the top 10 as query values", async () => {
		const { client, sent } = recordingClient();

		await client.discover.listTop10({ window: "week", limit: 10, include: ["images"], fields: "id,title" });

		const url = new URL(sent[0] ?? "");
		expect(url.pathname).toBe("/v1/discover/popular");
		expect(url.searchParams.get("window")).toBe("week");
		expect(url.searchParams.get("include")).toBe("images");
		expect(url.searchParams.get("fields")).toBe("id,title");
		expect(url.searchParams.get("limit")).toBe("10");
	});

	test("infers selected fields in the top 10 cards", async () => {
		const { client } = recordingClient();

		const top10 = await client.discover.listTop10({ fields: "id,title" });

		expectTypeOf(top10.items?.[0]?.metadata).toEqualTypeOf<{ id: string; title: string } | undefined>();
	});

	test("returns full top 10 cards when no projection is requested", async () => {
		const { client } = recordingClient();

		const top10 = await client.discover.listTop10();

		expectTypeOf(top10.items?.[0]?.metadata).toEqualTypeOf<MetadataListItem | undefined>();
	});
});
