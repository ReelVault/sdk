import { describe, expect, test } from "bun:test";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

/**
 * Query and body serialization of the final 1.4.0 catalog additions. A
 * recording fetcher stands in for the server; the transport never validates
 * payloads, so every key must reach it unchanged.
 */

const ORIGIN = "http://reelvault.test";
const BASE_URL = `${ORIGIN}/v1`;

interface SentRequest {
	method: string;
	url: string;
	body: unknown;
}

const DEFAULT_RESPONSE = { ok: true };

function recordingClient(response: unknown = DEFAULT_RESPONSE) {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({
			method: options.method ?? "GET",
			url,
			body: typeof options.body === "string" ? JSON.parse(options.body) : undefined,
		});

		return Promise.resolve(Response.json(response));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("catalog list query serialization", () => {
	test("grouping, folder order, unwatched-first and the new facets reach the query string", async () => {
		const { client, sent } = recordingClient({ data: [], groups: [] });

		await client.metadata.getAll({
			groupBy: "decade",
			foldersFirst: true,
			unwatchedFirst: true,
			sortBy: "title",
			sortOrder: "asc",
			facets: ["resolution", "audioLanguage", "subtitleLanguage"],
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/metadata");
		expect(url.searchParams.get("groupBy")).toBe("decade");
		expect(url.searchParams.get("foldersFirst")).toBe("true");
		expect(url.searchParams.get("unwatchedFirst")).toBe("true");
		expect(url.searchParams.get("sortBy")).toBe("title");
		expect(url.searchParams.getAll("facets")).toEqual(["resolution", "audioLanguage", "subtitleLanguage"]);
	});

	test("false modifiers are sent as false, not dropped", async () => {
		const { client, sent } = recordingClient({ data: [] });

		await client.metadata.getAll({ groupBy: "none", foldersFirst: false, unwatchedFirst: false });

		const url = new URL(sent[0]?.url ?? "");
		expect(url.searchParams.get("groupBy")).toBe("none");
		expect(url.searchParams.get("foldersFirst")).toBe("false");
		expect(url.searchParams.get("unwatchedFirst")).toBe("false");
	});

	test("the facet endpoint accepts the stream-derived facet names", async () => {
		const { client, sent } = recordingClient({});

		await client.metadata.getFacets({ facets: ["resolution", "audioLanguage", "subtitleLanguage"] });

		expect(sent).toEqual([
			{
				method: "GET",
				url: `${BASE_URL}/metadata/facets?facets=resolution&facets=audioLanguage&facets=subtitleLanguage`,
				body: undefined,
			},
		]);
	});

	test("resolution and language filters reach the catalog query", async () => {
		const { client, sent } = recordingClient({ data: [] });

		await client.metadata.getAll({ resolution: "1080p", audioLanguage: "en", subtitleLanguage: "de" });

		expect(sent).toEqual([
			{
				method: "GET",
				url: `${BASE_URL}/metadata?resolution=1080p&audioLanguage=en&subtitleLanguage=de`,
				body: undefined,
			},
		]);
	});

	test("the facet endpoint sends the same filters next to the requested facets", async () => {
		const { client, sent } = recordingClient({});

		await client.metadata.getFacets({
			facets: ["resolution", "audioLanguage", "subtitleLanguage"],
			resolution: "2160p",
			audioLanguage: "pl",
			subtitleLanguage: "fr",
		});

		expect(sent).toEqual([
			{
				method: "GET",
				url: `${BASE_URL}/metadata/facets?facets=resolution&facets=audioLanguage&facets=subtitleLanguage&resolution=2160p&audioLanguage=pl&subtitleLanguage=fr`,
				body: undefined,
			},
		]);
	});

	test("a legacy call without the new filters keeps its original query", async () => {
		const { client, sent } = recordingClient({ data: [] });

		await client.metadata.getAll({ limit: 1 });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/metadata?limit=1`, body: undefined }]);
	});
});

describe("rating requests", () => {
	test("POST carries the precise value and reads it back from the DTO", async () => {
		const dto = {
			id: "rating-1",
			profileId: "profile-1",
			metadataId: "meta-1",
			rating: 2,
			ratingValue: 8.5,
			createdAt: "2026-01-01T00:00:00.000Z",
			updatedAt: "2026-01-01T00:00:00.000Z",
		};
		const { client, sent } = recordingClient(dto);

		const result = await client.me.rate({ metadataId: "meta-1", ratingValue: 8.5 });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/ratings`, body: { metadataId: "meta-1", ratingValue: 8.5 } }]);
		expect(result.ratingValue).toBe(8.5);
		expect(result.rating).toBe(2);
	});

	test("PUT updates one title by id and sends only the allowed body fields", async () => {
		const dto = {
			id: "rating-1",
			profileId: "profile-1",
			metadataId: "meta-2",
			rating: 1,
			ratingValue: 6.25,
			createdAt: "2026-01-01T00:00:00.000Z",
			updatedAt: "2026-01-02T00:00:00.000Z",
		};
		const { client, sent } = recordingClient(dto);

		const result = await client.me.updateRating("meta-2", { rating: 1, ratingValue: 6.25 });

		expect(sent).toEqual([{ method: "PUT", url: `${BASE_URL}/me/ratings/meta-2`, body: { rating: 1, ratingValue: 6.25 } }]);
		expect(result.metadataId).toBe("meta-2");
		expect(result.ratingValue).toBe(6.25);
	});

	test("a null value clears the numeric score without dropping the key", async () => {
		const { client, sent } = recordingClient({ rating: 1, ratingValue: null });

		const result = await client.me.updateRating("meta-3", { rating: 1, ratingValue: null });

		expect(sent).toEqual([{ method: "PUT", url: `${BASE_URL}/me/ratings/meta-3`, body: { rating: 1, ratingValue: null } }]);
		expect(result.ratingValue).toBeNull();
	});

	test("legacy rating responses without ratingValue still deserialize", async () => {
		const { client } = recordingClient({ id: "rating-1", profileId: "profile-1", metadataId: "meta-1", rating: 1 });

		const result = await client.me.updateRating("meta-1", { rating: 1 });

		expect(result.ratingValue).toBeUndefined();
		expect(result.rating).toBe(1);
	});
});
