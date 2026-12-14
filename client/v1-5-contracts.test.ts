import { describe, expect, test } from "bun:test";
import { BASE_URL, recordingClient, type SentRequest } from "../tests/helpers/recording-client";
import { ReelVaultValidationError } from "./index";

/**
 * Request contracts of the methods 1.5.0 added: each sends the documented method, path and body or query, and a
 * missing identifier never reaches the network. A recording fetcher stands in for the server, as in `feature-contracts.test.ts`.
 */

const param = (request: SentRequest | undefined, name: string) => new URL(request?.url ?? "").searchParams.get(name);

describe("1.5.0 cast request contracts", () => {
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

describe("1.5.0 push device request contracts", () => {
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

		await client.notifications.unregisterDevice("device-1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/push-devices/device-1`, body: undefined }]);
	});

	test("the caller's devices are read from the devices route", async () => {
		const { client, sent } = recordingClient();

		await client.notifications.listDevices();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/push-devices`, body: undefined }]);
	});

	test("a device without an id is refused before any request is sent", async () => {
		const { client, sent } = recordingClient();

		await expect(client.notifications.unregisterDevice("")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});
});

describe("1.5.0 playlist request contracts", () => {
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

	test("a playlist is renamed with a PATCH on its route, and deleted with a DELETE on the same route", async () => {
		const { client, sent } = recordingClient();

		await client.playlists.rename("playlist/1", { name: "Sunday" });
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
		await client.playlists.removeItem("playlist/1", "item/1");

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

		await expect(client.playlists.removeItem("playlist-1", "")).rejects.toThrow(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});
});

describe("1.5.0 combined update request contracts", () => {
	test("the combined preview posts the force flag as a dry-run install of every component", async () => {
		const { client, sent } = recordingClient();

		await client.admin.previewInstallAll({ force: true });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "all", force: true, dryRun: true } }]);
	});

	test("the combined preview with no options still names every component and the dry run", async () => {
		const { client, sent } = recordingClient();

		await client.admin.previewInstallAll();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "all", dryRun: true } }]);
	});

	test("the combined install sends its confirmation token to the install route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.installAll({ confirmToken: "token-1" });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/update/install`, body: { target: "all", confirmToken: "token-1", dryRun: false } },
		]);
	});
});
