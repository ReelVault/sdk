import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { FacetResultsSchema } from "../../common/contract/page";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

/** Facet counts come from GET /v1/metadata/facets with the typed filter object as query parameters. */

const ORIGIN = "http://reelvault.test";

describe("metadata facets request contract", () => {
	test("getFacets records a GET on /v1/metadata/facets carrying the query and parses typed results", async () => {
		const sent: Array<{ method: string; url: string }> = [];
		const body = {
			genre: {
				"g-action": { value: "g-action", label: "Action", count: 3 },
			},
			decade: {
				"1990": { value: "1990", count: 1 },
			},
		};
		const fetcher: Fetcher = (url, options) => {
			sent.push({ method: options.method ?? "GET", url });

			return Promise.resolve(Response.json(body));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		const result = await client.metadata.getFacets({
			facets: ["genre", "decade"],
			genreIds: "g-action",
			q: "blade runner",
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/metadata/facets");
		expect(url.searchParams.getAll("facets")).toEqual(["genre", "decade"]);
		expect(url.searchParams.get("genreIds")).toBe("g-action");
		expect(url.searchParams.get("q")).toBe("blade runner");
		expect(Value.Check(FacetResultsSchema, result)).toBe(true);
		expect(result).toEqual(body);
	});
});
