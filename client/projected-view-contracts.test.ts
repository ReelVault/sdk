import { describe, expect, expectTypeOf, test } from "bun:test";
import type {
	CollectionWithRelations,
	MediaFile,
	MetadataDetailsViewResponse,
	MetadataWithRelation,
	RecommendationReason,
	SeasonWithEpisodes,
} from "@sdk/common";
import type { Fetcher } from "./core/types";
import { ReelVaultClient } from "./index";

/**
 * The discover and details views return different shapes depending on `fields`
 * and `sections`/`include`. These checks pin both the query the client sends and
 * the type a caller gets back for a selected and an omitted section.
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

describe("discover view projection", () => {
	test("sends the selected sections and fields as separate query values", async () => {
		const { client, sent } = recordingClient();

		await client.discover.getDiscoverView({ limit: 5, sections: ["trending", "recentlyAddedMovies"], fields: "id,title" });

		const url = new URL(sent[0] ?? "");
		expect(url.pathname).toBe("/v1/discover");
		expect(url.searchParams.getAll("sections")).toEqual(["trending", "recentlyAddedMovies"]);
		expect(url.searchParams.get("fields")).toBe("id,title");
		expect(url.searchParams.get("limit")).toBe("5");
	});

	test("infers selected fields in requested sections and optionality in the others", async () => {
		const { client } = recordingClient();

		const view = await client.discover.getDiscoverView({ fields: "id,title", sections: ["trending"] });

		expectTypeOf(view.trending).toEqualTypeOf<Array<{ id: string; title: string }>>();
		expectTypeOf(view.recommendations).toEqualTypeOf<Array<{ id: string; title: string }> | undefined>();
		expectTypeOf(view.recentlyAddedMovies).toEqualTypeOf<Array<{ id: string; title: string }> | undefined>();
		expectTypeOf(view.recommendationReasons).toEqualTypeOf<RecommendationReason[] | undefined>();
	});

	test("returns full metadata rows for every section when no projection is requested", async () => {
		const { client } = recordingClient();

		const view = await client.discover.getDiscoverView();

		expectTypeOf(view.trending).toEqualTypeOf<MetadataWithRelation[]>();
		expectTypeOf(view.recommendations).toEqualTypeOf<MetadataWithRelation[]>();
	});
});

describe("details view projection", () => {
	test("sends include and fields on the details route", async () => {
		const { client, sent } = recordingClient();

		await client.metadata.getDetailsView("m-1", { fields: "id,title", include: ["mediaFiles", "similar"] });

		const url = new URL(sent[0] ?? "");
		expect(url.pathname).toBe("/v1/metadata/m-1/details-view");
		expect(url.searchParams.getAll("include")).toEqual(["mediaFiles", "similar"]);
		expect(url.searchParams.get("fields")).toBe("id,title");
	});

	test("infers selected fields in metadata and similar, and optionality in omitted sections", async () => {
		const { client } = recordingClient();

		const view = await client.metadata.getDetailsView("m-1", { fields: "id,title", include: ["mediaFiles", "similar"] });

		expectTypeOf(view.metadata).toEqualTypeOf<{ id: string; title: string }>();
		expectTypeOf(view.similar).toEqualTypeOf<Array<{ id: string; title: string }>>();
		expectTypeOf(view.specialsCount).toEqualTypeOf<number>();
		expectTypeOf(view.mediaFiles).toEqualTypeOf<MediaFile[]>();
		expectTypeOf(view.seasons).toEqualTypeOf<SeasonWithEpisodes[] | undefined>();
		expectTypeOf(view.userState).toEqualTypeOf<MetadataDetailsViewResponse["userState"] | undefined>();
		expectTypeOf(view.smartPlay).toEqualTypeOf<MetadataDetailsViewResponse["smartPlay"] | undefined>();
		expectTypeOf(view.collection).toEqualTypeOf<CollectionWithRelations | null | undefined>();
	});

	test("keeps the full aggregate when include and fields are omitted", async () => {
		const { client } = recordingClient();

		const view = await client.metadata.getDetailsView("m-1");

		expectTypeOf(view.metadata).toEqualTypeOf<MetadataWithRelation>();
		expectTypeOf(view.specialsCount).toEqualTypeOf<number>();
		expectTypeOf(view.similar).toEqualTypeOf<MetadataWithRelation[]>();
		expectTypeOf(view.collection).toEqualTypeOf<CollectionWithRelations | null>();
		expectTypeOf(view.mediaFiles).toEqualTypeOf<MediaFile[]>();
		expectTypeOf(view.seasons).toEqualTypeOf<SeasonWithEpisodes[]>();
		expectTypeOf(view.userState).toEqualTypeOf<MetadataDetailsViewResponse["userState"]>();
	});
});
