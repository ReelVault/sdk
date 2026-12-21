import { describe, expect, test } from "bun:test";

import { BASE_URL, recordingClient, type SentRequest } from "../tests/helpers/recording-client";
import { ReelVaultValidationError } from "./index";

/**
 * Request contracts of the cast, push-device, playlist and combined-update
 * methods: each sends the documented method, path and body or query, and a
 * missing identifier never reaches the network. A recording fetcher stands in for the server, as in `feature-contracts.test.ts`.
 */

const param = (request: SentRequest | undefined, name: string) => new URL(request?.url ?? "").searchParams.get(name);

describe("cast request contracts", () => {
	test("a cast URL is requested with a POST on the session's cast route", async () => {
		const { client, sent } = recordingClient();

		await client.playbackSessions.createCastUrl("session-1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/playback-sessions/session-1/cast-links`, body: undefined }]);
	});

	test("a cast URL without a session is refused before any request is sent", async () => {
		const { client, sent } = recordingClient();

		await expect(client.playbackSessions.createCastUrl("")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});
});

describe("push device request contracts", () => {
	test("a registration posts the token, platform and profile to the devices route", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.registerDevice({ token: "ExponentPushToken[abc123XYZ]", platform: "ios", profileId: "profile-1" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/me/push-devices`,
				body: { token: "ExponentPushToken[abc123XYZ]", platform: "ios", profileId: "profile-1" },
			},
		]);
	});

	test("a device is removed by its id with a DELETE on its own route", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.deleteDevice("device-1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/push-devices/device-1`, body: undefined }]);
	});

	test("the caller's devices are read from the devices route", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.listDevices();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/push-devices`, body: undefined }]);
	});

	test("a device without an id is refused before any request is sent", async () => {
		const { client, sent } = recordingClient();

		await expect(client.notifications.deleteDevice("")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});
});

describe("playlist request contracts", () => {
	test("a playlist is read from its route, with its id sent as one segment", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.get("playlist/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/playlists/playlist%2F1`, body: undefined }]);
	});

	test("the playlists are read one page at a time from the playlists route", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.list({ page: 2, limit: 10 });

		expect(new URL(sent[0]?.url ?? "").pathname).toBe("/v1/me/playlists");
		expect(sent[0]?.method).toBe("GET");
		expect(param(sent[0], "page")).toBe("2");
		expect(param(sent[0], "limit")).toBe("10");
	});

	test("a playlist is created with its name and description", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.create({ name: "Weekend", description: null });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/me/playlists`, body: { name: "Weekend", description: null } }]);
	});

	test("a playlist is renamed through update with a PATCH on its route, and deleted with a DELETE on the same route", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.update("playlist/1", { name: "Sunday" });
		await client.playlists.delete("playlist/1");

		expect(sent).toEqual([
			{ method: "PATCH", url: `${BASE_URL}/me/playlists/playlist%2F1`, body: { name: "Sunday" } },
			{ method: "DELETE", url: `${BASE_URL}/me/playlists/playlist%2F1`, body: undefined },
		]);
	});

	test("a playlist's items are read one page at a time from its items route", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.listItems("playlist/1", { page: 1, limit: 50 });

		expect(new URL(sent[0]?.url ?? "").pathname).toBe("/v1/me/playlists/playlist%2F1/items");
		expect(param(sent[0], "page")).toBe("1");
		expect(param(sent[0], "limit")).toBe("50");
	});

	test("an item is added by its title id, and removed by its own item id", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.addItem("playlist/1", { metadataId: "title-1" });
		await client.playlists.deleteItem("playlist/1", "item/1");

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/playlists/playlist%2F1/items`, body: { metadataId: "title-1" } },
			{ method: "DELETE", url: `${BASE_URL}/me/playlists/playlist%2F1/items/item%2F1`, body: undefined },
		]);
	});

	test("the new item order is sent in one PUT to the playlist's order route", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.reorder("playlist/1", { itemIds: ["item-2", "item-1"] });

		expect(sent).toEqual([
			{ method: "PUT", url: `${BASE_URL}/me/playlists/playlist%2F1/items/order`, body: { itemIds: ["item-2", "item-1"] } },
		]);
	});

	test("an item removal without an item id is refused before any request is sent", async () => {
		const { client, sent } = recordingClient();

		await expect(client.playlists.deleteItem("playlist-1", "")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("the default list is read from its own route, and updated with a merge-patch", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.getDefaultList();
		await client.playlists.update("playlist-1", { autoRemoveWatched: false });

		expect(sent).toEqual([
			{ method: "GET", url: `${BASE_URL}/me/playlists/default`, body: undefined },
			{ method: "PATCH", url: `${BASE_URL}/me/playlists/playlist-1`, body: { autoRemoveWatched: false } },
		]);
	});

	test("the default list's items are read with the catalog filters from its items route", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.listDefaultItems({ page: 1, limit: 50, q: "blade", type: "movie", watched: "false" });

		expect(new URL(sent[0]?.url ?? "").pathname).toBe("/v1/me/playlists/default/items");
		expect(param(sent[0], "q")).toBe("blade");
		expect(param(sent[0], "type")).toBe("movie");
		expect(param(sent[0], "watched")).toBe("false");
	});

	test("a title is added to the default list by its title id, and removed by the same id", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.addToDefaultList("meta/1");
		await client.playlists.deleteFromDefaultList("meta/1");

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/playlists/default/items`, body: { metadataId: "meta/1" } },
			{ method: "DELETE", url: `${BASE_URL}/me/playlists/default/items/meta%2F1`, body: undefined },
		]);
	});

	test("bulk add and remove post the ids to their own default routes, and clear empties the list", async () => {
		const { client, sent } = recordingClient({ success: true, added: 2, removed: 0 });

		await client.playlists.bulkAddToDefaultList(["meta-1", "meta-2"]);
		await client.playlists.bulkDeleteFromDefaultList(["meta-3"]);
		await client.playlists.clearDefaultList();

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/me/playlists/default/items/bulk-create`, body: { metadataIds: ["meta-1", "meta-2"] } },
			{ method: "POST", url: `${BASE_URL}/me/playlists/default/items/bulk-delete`, body: { metadataIds: ["meta-3"] } },
			{ method: "DELETE", url: `${BASE_URL}/me/playlists/default/items`, body: undefined },
		]);
	});

	test("getDefaultListMembership reads the encoded title route of the default list", async () => {
		const { client, sent } = recordingClient({ inDefaultList: true });

		const result = await client.playlists.getDefaultListMembership("meta/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/playlists/default/items/meta%2F1`, body: undefined }]);
		expect(result.inDefaultList).toBe(true);
	});
});

describe("combined update request contracts", () => {
	test("the combined preview posts the force flag as a dry-run install of every component", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.previewInstallAll({ force: true });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "all", force: true, dryRun: true } }]);
	});

	test("the combined preview with no options still names every component and the dry run", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.previewInstallAll();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "all", dryRun: true } }]);
	});

	test("the combined install sends its confirmation token to the install route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.settings.installAll({ confirmToken: "token-1" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "all", confirmToken: "token-1", dryRun: false } },
		]);
	});
});
