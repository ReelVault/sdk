import { describe, expect, test } from "bun:test";
import type { Fetcher } from "../core/types";
import { ReelVaultClient, SearchClient } from "../index";

/** Universal search sends the typed filter object as query parameters on GET /v1/search. */

const ORIGIN = "http://reelvault.test";

describe("universal search request contract", () => {
	test("get records a GET on /v1/search carrying the query", async () => {
		const sent: Array<{ method: string; url: string }> = [];
		const fetcher: Fetcher = (url, options) => {
			sent.push({ method: options.method ?? "GET", url });

			return Promise.resolve(Response.json({ data: [], page: 2, limit: 10, total: 0, totalPages: 0, hasMore: false }));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		const result = await client.search.get({
			q: "blade runner",
			types: ["movie", "person"],
			page: 2,
			limit: 10,
			fields: "id,title",
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/search");
		expect(url.searchParams.get("q")).toBe("blade runner");
		expect(url.searchParams.getAll("types")).toEqual(["movie", "person"]);
		expect(url.searchParams.get("page")).toBe("2");
		expect(url.searchParams.get("limit")).toBe("10");
		expect(url.searchParams.get("fields")).toBe("id,title");
		expect(result.data).toEqual([]);
	});

	test("the resource is exported and constructed by ReelVaultClient", () => {
		const client = new ReelVaultClient({ baseUrl: ORIGIN });

		expect(client.search).toBeInstanceOf(SearchClient);
	});
});
