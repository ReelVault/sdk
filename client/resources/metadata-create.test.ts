import { describe, expect, expectTypeOf, test } from "bun:test";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

describe("metadata create client", () => {
	test("create POSTs the create body to /metadata and returns the created title", async () => {
		const created = { id: "m-1", title: "Solaris", type: "movie" };
		const { client, sent } = recordingClient(created);
		const body = { title: "Solaris", type: "movie" as const, releaseDate: "1972-01-01" };

		const result = await client.metadata.create(body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/metadata`, body }]);
		expect(result.id).toBe("m-1");
		expect(result.title).toBe("Solaris");
	});

	test("create sends fields as a query when the caller projects the created title", async () => {
		const { client, sent } = recordingClient({ id: "m-1", title: "Solaris" });

		const result = await client.metadata.create({ title: "Solaris", type: "movie", releaseDate: "1972-01-01" }, { fields: "id,title" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/metadata?fields=id%2Ctitle`,
				body: { title: "Solaris", type: "movie", releaseDate: "1972-01-01" },
			},
		]);
		// The new-content call-outs are appended after the projection, so they stay typed though unselected.
		expectTypeOf(result.newContent).toEqualTypeOf<"title" | "episodes" | null | undefined>();
		expectTypeOf(result.latestMediaCreatedAt).toEqualTypeOf<string | null | undefined>();
	});
});
