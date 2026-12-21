import { describe, expect, expectTypeOf, test } from "bun:test";

import type { EpisodeByIdResponse } from "@sdk/common/episode.types";
import type { SeasonListItem, SeasonProgress } from "@sdk/common/season.types";

import { COMPANY_METADATA_MAX_LIMIT } from "../../common/companies.types";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/** Transport contract of the catalog facet resources: companies, genres, keywords, people, seasons, episodes. */

describe("companies client", () => {
	test("list sends paging, fields, the name filter and sorting to GET /companies", async () => {
		const { client, sent } = recordingClient();

		await client.companies.list({
			page: 2,
			limit: 10,
			cursor: "cur-1",
			fields: "id,name",
			name: "A24",
			sortBy: "name",
			sortOrder: "desc",
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/companies");
		expect([...url.searchParams.entries()]).toEqual([
			["page", "2"],
			["limit", "10"],
			["cursor", "cur-1"],
			["fields", "id,name"],
			["name", "A24"],
			["sortBy", "name"],
			["sortOrder", "desc"],
		]);
	});

	test("get encodes the id as one segment and sends fields", async () => {
		const { client, sent } = recordingClient();

		await client.companies.get("comp/1", { fields: "id,name" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/companies/comp%2F1?fields=id%2Cname`, body: undefined }]);
	});

	test("listMetadata sends the limit to the company's metadata route", async () => {
		const { client, sent } = recordingClient();

		await client.companies.listMetadata("comp/1", { limit: 5 });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata?limit=5`, body: undefined }]);
	});

	test("listMetadata without a limit sends no query, leaving the server default to apply", async () => {
		const { client, sent } = recordingClient();

		await client.companies.listMetadata("comp/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata`, body: undefined }]);
	});

	test("listMetadata at the max limit sends that limit unchanged", async () => {
		const { client, sent } = recordingClient();

		await client.companies.listMetadata("comp/1", { limit: COMPANY_METADATA_MAX_LIMIT });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata?limit=100`, body: undefined }]);
	});

	test("listMetadata clamps out-of-range integer limits into 1..100 like the server", async () => {
		const { client, sent } = recordingClient();

		await client.companies.listMetadata("comp/1", { limit: 0 });
		await client.companies.listMetadata("comp/1", { limit: -5 });
		await client.companies.listMetadata("comp/1", { limit: COMPANY_METADATA_MAX_LIMIT + 50 });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata?limit=1`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata?limit=1`, body: undefined },
			{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata?limit=100`, body: undefined },
		]);
	});

	test("listMetadata leaves a fractional limit for the server's validation refusal", async () => {
		const { client, sent } = recordingClient();

		await client.companies.listMetadata("comp/1", { limit: 1.5 });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/companies/comp%2F1/metadata?limit=1.5`, body: undefined }]);
	});
});

describe("genres client", () => {
	test("list sends paging, fields, the name filter and sorting to GET /genres", async () => {
		const { client, sent } = recordingClient();

		await client.genres.list({ page: 1, limit: 20, fields: "id,name", name: "Dra", sortBy: "name", sortOrder: "asc" });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/genres");
		expect([...url.searchParams.entries()]).toEqual([
			["page", "1"],
			["limit", "20"],
			["fields", "id,name"],
			["name", "Dra"],
			["sortBy", "name"],
			["sortOrder", "asc"],
		]);
	});

	test("get encodes the id as one segment and sends fields", async () => {
		const { client, sent } = recordingClient();

		await client.genres.get("gen/re", { fields: "id,name" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/genres/gen%2Fre?fields=id%2Cname`, body: undefined }]);
	});
});

describe("keywords client", () => {
	test("list sends cursor paging, fields, the name filter and sorting to GET /keywords", async () => {
		const { client, sent } = recordingClient();

		await client.keywords.list({ cursor: "cur-9", limit: 5, fields: "id,name", name: "space", sortBy: "createdAt" });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/keywords");
		expect([...url.searchParams.entries()]).toEqual([
			["cursor", "cur-9"],
			["limit", "5"],
			["fields", "id,name"],
			["name", "space"],
			["sortBy", "createdAt"],
		]);
	});

	test("get encodes the id as one segment and sends fields", async () => {
		const { client, sent } = recordingClient();

		await client.keywords.get("key/1", { fields: "id,name" });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/keywords/key%2F1?fields=id%2Cname`, body: undefined }]);
	});
});

describe("people client", () => {
	test("list sends cursor paging, fields, filter, sorting and the repeated include to GET /people", async () => {
		const { client, sent } = recordingClient();

		await client.people.list({ cursor: "cur-1", fields: "id,name", name: "Ada", sortBy: "name", include: ["image"] });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/people");
		expect([...url.searchParams.entries()]).toEqual([
			["cursor", "cur-1"],
			["fields", "id,name"],
			["name", "Ada"],
			["sortBy", "name"],
			["include", "image"],
		]);
	});

	test("get encodes the id as one segment and sends fields and include", async () => {
		const { client, sent } = recordingClient();

		await client.people.get("per/1", { fields: "id,name", include: ["image"] });

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/people/per%2F1?fields=id%2Cname&include=image`, body: undefined }]);
	});

	test("refresh sends the default scope to the person's refresh route", async () => {
		const { client, sent } = recordingClient();

		await client.people.refresh("per/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/people/per%2F1/refresh`, body: { scope: "all" } }]);
	});

	test("refreshImage sends scope images to the person's refresh route", async () => {
		const { client, sent } = recordingClient();

		await client.people.refreshImage("per/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/people/per%2F1/refresh`, body: { scope: "images" } }]);
	});

	test("bulkRefresh sends the ids to POST /people/bulk-refresh", async () => {
		const { client, sent } = recordingClient();

		await client.people.bulkRefresh(["per-1", "per-2"]);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/people/bulk-refresh`, body: { ids: ["per-1", "per-2"] } }]);
	});
});

describe("seasons client", () => {
	test("list sends paging, fields, filters, sorting and include=progress to GET /seasons and keeps progress in the row type", async () => {
		const { client, sent } = recordingClient();

		await client.seasons.list({
			page: 1,
			limit: 10,
			fields: "id,name",
			metadataId: "meta-1",
			seasonNumber: 2,
			sortBy: "seasonNumber",
			sortOrder: "desc",
			include: ["progress"],
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/seasons");
		expect([...url.searchParams.entries()]).toEqual([
			["page", "1"],
			["limit", "10"],
			["fields", "id,name"],
			["metadataId", "meta-1"],
			["seasonNumber", "2"],
			["sortBy", "seasonNumber"],
			["sortOrder", "desc"],
			["include", "progress"],
		]);

		const full = await client.seasons.list({ metadataId: "meta-1", include: ["progress"] });
		expectTypeOf(full.data).toEqualTypeOf<SeasonListItem[]>();
		expectTypeOf<SeasonListItem["progress"]>().toEqualTypeOf<SeasonProgress | undefined>();
	});

	test("get encodes the id as one segment and repeats each include value", async () => {
		const { client, sent } = recordingClient();

		await client.seasons.get("sea/1", { fields: "id,name", include: ["episodes", "images", "progress"] });

		expect(sent).toEqual([
			{
				method: "GET",
				url: `${BASE_URL}/seasons/sea%2F1?fields=id%2Cname&include=episodes&include=images&include=progress`,
				body: undefined,
			},
		]);
	});
});

describe("episodes client", () => {
	test("list repeats each include value and returns the by-id row type", async () => {
		const { client, sent } = recordingClient();

		const page = await client.episodes.list({
			page: 1,
			limit: 10,
			fields: "id,title",
			seasonId: "sea-1",
			episodeNumber: 3,
			sortBy: "episodeNumber",
			include: ["state", "mediaFiles"],
		});

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/episodes");
		expect([...url.searchParams.entries()]).toEqual([
			["page", "1"],
			["limit", "10"],
			["fields", "id,title"],
			["seasonId", "sea-1"],
			["episodeNumber", "3"],
			["sortBy", "episodeNumber"],
			["include", "state"],
			["include", "mediaFiles"],
		]);
		expectTypeOf(page.data).toEqualTypeOf<Array<{ id: string; title: string | null }>>();

		const full = await client.episodes.list({ include: ["mediaFiles"] });
		expectTypeOf(full.data).toEqualTypeOf<EpisodeByIdResponse[]>();
	});

	test("get encodes the id as one segment and sends fields and include", async () => {
		const { client, sent } = recordingClient();

		await client.episodes.get("ep/1", { fields: "id,title", include: ["mediaFiles", "state"] });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/episodes/ep%2F1?fields=id%2Ctitle&include=mediaFiles&include=state`, body: undefined },
		]);
	});

	test("getNeighbors encodes the id as one segment", async () => {
		const { client, sent } = recordingClient();

		await client.episodes.getNeighbors("ep/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/episodes/ep%2F1/neighbors`, body: undefined }]);
	});

	test("refresh sends the default scope to the episode's refresh route", async () => {
		const { client, sent } = recordingClient();

		await client.episodes.refresh("ep/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/episodes/ep%2F1/refresh`, body: { scope: "all" } }]);
	});

	test("refreshImage sends scope images to the episode's refresh route", async () => {
		const { client, sent } = recordingClient();

		await client.episodes.refreshImage("ep/1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/episodes/ep%2F1/refresh`, body: { scope: "images" } }]);
	});

	test("bulkRefresh sends the ids to POST /episodes/bulk-refresh", async () => {
		const { client, sent } = recordingClient();

		await client.episodes.bulkRefresh(["ep-1", "ep-2"]);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/episodes/bulk-refresh`, body: { ids: ["ep-1", "ep-2"] } }]);
	});
});
