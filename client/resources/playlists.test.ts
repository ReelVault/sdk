import { expect, expectTypeOf, test } from "bun:test";

import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

const ORIGIN = "http://reelvault.test";

test("asks a playlist's items for the title cards with include and fields in the query", async () => {
	const urls: string[] = [];
	const fetcher: Fetcher = (url) => {
		urls.push(url);

		return Promise.resolve(Response.json({ page: 1, limit: 100, total: 0, totalPages: 0, data: [], hasMore: false, hiddenCount: 0 }));
	};
	const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

	await client.playlists.listItems("playlist-1", { include: ["metadata", "state"], fields: "title,images.imageType", limit: 50 });

	const url = new URL(urls[0] ?? "");
	expect(url.pathname).toBe("/v1/me/playlists/playlist-1/items");
	expect(url.searchParams.getAll("include")).toEqual(["metadata", "state"]);
	expect(url.searchParams.get("fields")).toBe("title,images.imageType");
	expect(url.searchParams.get("limit")).toBe("50");
});

test("the title card carries its id even when fields does not ask for it", async () => {
	const urls: string[] = [];
	const fetcher: Fetcher = (url) => {
		urls.push(url);

		return Promise.resolve(Response.json({ page: 1, limit: 100, total: 0, totalPages: 0, data: [], hasMore: false, hiddenCount: 0 }));
	};
	const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

	const result = await client.playlists.listItems("playlist-1", { include: ["metadata"], fields: "title" });
	const item = result.data[0];

	expectTypeOf(item?.metadata?.id).toEqualTypeOf<string | undefined>();
	expect(new URL(urls[0] ?? "").searchParams.get("fields")).toBe("title");
});
