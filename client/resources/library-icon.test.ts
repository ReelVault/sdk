import { describe, expect, test } from "bun:test";

import { BASE_URL, ORIGIN, recordingClient } from "../../tests/helpers/recording-client";
import { ReelVaultClient } from "../index";

describe("library icon client", () => {
	test("uploading an icon sends the file as multipart field 'file' with PUT to the icon route", async () => {
		const { client, sent } = recordingClient({ icon: "upload:2026-12-06T10:00:00.000Z" });
		const file = new Blob(["png-bytes"], { type: "image/png" });

		const reply = await client.libraries.uploadLibraryIcon("library-1", file);

		expect(reply).toEqual({ icon: "upload:2026-12-06T10:00:00.000Z" });
		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("PUT");
		expect(sent[0]?.url).toBe(`${BASE_URL}/libraries/library-1/icon`);
		const body = sent[0]?.body;
		expect(body).toBeInstanceOf(FormData);
		const uploaded = (body as FormData).get("file");
		expect(uploaded).toBeInstanceOf(Blob);
		expect((uploaded as Blob).type).toBe("image/png");
	});

	test("deleting the icon sends DELETE to the icon route", async () => {
		const { client, sent } = recordingClient({ success: true });

		await client.libraries.deleteLibraryIcon("library-1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/libraries/library-1/icon`, body: undefined }]);
	});

	test("the icon URL carries the icon value as a version so a replaced icon is not cached", () => {
		const client = new ReelVaultClient({ baseUrl: ORIGIN });

		expect(client.libraries.getLibraryIconUrl("library-1")).toBe(`${BASE_URL}/libraries/library-1/icon`);
		expect(client.libraries.getLibraryIconUrl("library-1", "upload:2026-12-06T10:00:00.000Z")).toBe(
			`${BASE_URL}/libraries/library-1/icon?v=upload%3A2026-12-06T10%3A00%3A00.000Z`,
		);
	});
});
