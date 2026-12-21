import { expect, test } from "bun:test";

import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

test("reordering libraries sends the ids in their new order to PUT /libraries/order", async () => {
	const { client, sent } = recordingClient();

	await client.libraries.reorder(["library-2", "library-1"]);

	expect(sent).toEqual([{ method: "PUT", url: `${BASE_URL}/libraries/order`, body: { libraryIds: ["library-2", "library-1"] } }]);
});
