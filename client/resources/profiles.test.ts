import { describe, expect, expectTypeOf, test } from "bun:test";
import type { ProfilePreferences } from "../../common/profile-preferences.types";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the profile methods without a pin yet (`create`, `update`
 * and `copyPreferences` are pinned in their own files): a recording fetcher
 * makes method, URL, query and body the observable result, so a route
 * regression fails here instead of at a consumer.
 */

describe("profile reads and writes", () => {
	test("getAll sends paging, fields and filters as query values", async () => {
		const { client, sent } = recordingClient({ data: [], page: 1, limit: 20, total: 0, totalPages: 0, hasMore: false });

		await client.profiles.getAll({ page: 1, limit: 20, fields: "hasPin,name", name: "Kids" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/profiles");
		expect(url.searchParams.get("page")).toBe("1");
		expect(url.searchParams.get("limit")).toBe("20");
		expect(url.searchParams.get("fields")).toBe("hasPin,name");
		expect(url.searchParams.get("name")).toBe("Kids");
	});

	test("getById projects the core row by fields and keeps the preferences fragment in the type", async () => {
		const { client, sent } = recordingClient({ hasPin: true });

		const result = await client.profiles.getById("p/1", { fields: "hasPin", include: ["preferences"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/me/profiles/p%2F1");
		expect(url.searchParams.get("fields")).toBe("hasPin");
		expect(url.searchParams.getAll("include")).toEqual(["preferences"]);
		expectTypeOf(result.hasPin).toEqualTypeOf<boolean>();
		expectTypeOf(result.preferences).toEqualTypeOf<ProfilePreferences | undefined>();
	});

	test("delete removes the encoded profile route", async () => {
		const { client, sent } = recordingClient();

		await client.profiles.delete("p/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/profiles/p%2F1`, body: undefined }]);
	});

	test("listPolicies reads the profile policies route", async () => {
		const { client, sent } = recordingClient([{ id: "policy-kids", name: "Kids" }]);

		const result = await client.profiles.listPolicies();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/profile-policies`, body: undefined }]);
		expect(result[0]?.id).toBe("policy-kids");
	});

	test("switch patches the current session with the profile body verbatim", async () => {
		const { client, sent } = recordingClient({ unlockToken: "unlock-1" });

		const result = await client.profiles.switch({ profileId: "p-1", pin: "1234" });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/sessions/current`, body: { profileId: "p-1", pin: "1234" } }]);
		expect(result.unlockToken).toBe("unlock-1");
	});
});

describe("profile preferences", () => {
	test("getPreferences reads the encoded profile preferences route", async () => {
		const { client, sent } = recordingClient({ profileId: "p/1", theme: "dark" });

		const result = await client.profiles.getPreferences("p/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/me/profiles/p%2F1/preferences`, body: undefined }]);
		expect(result.theme).toBe("dark");
	});

	test("updatePreferences patches the preferences body verbatim", async () => {
		const { client, sent } = recordingClient({ profileId: "p-1", theme: "dark" });

		await client.profiles.updatePreferences("p-1", { theme: "dark", autoplay: false });

		expect(sent).toEqual([{ method: "PATCH", url: `${BASE_URL}/me/profiles/p-1/preferences`, body: { theme: "dark", autoplay: false } }]);
	});

	test("getPreferenceDefaults reads the defaults route", async () => {
		const { client, sent } = recordingClient({ theme: "system" });

		await client.profiles.getPreferenceDefaults();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/preferences/defaults`, body: undefined }]);
	});

	test("resetPreferences deletes the profile preferences", async () => {
		const { client, sent } = recordingClient({ profileId: "p-1" });

		await client.profiles.resetPreferences("p-1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/me/profiles/p-1/preferences`, body: undefined }]);
	});

	test("uploadAvatar puts the file as multipart field 'file' to the encoded avatar route", async () => {
		const { client, sent } = recordingClient({ avatarUrl: "/images/p-1.png" });

		await client.profiles.uploadAvatar("p/1", new Blob(["png"], { type: "image/png" }));

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("PUT");
		expect(sent[0]?.url).toBe(`${BASE_URL}/me/profiles/p%2F1/avatar`);
		const form = sent[0]?.body as FormData;
		expect(form).toBeInstanceOf(FormData);
		const file = form.get("file") as File;
		expect(file).toBeInstanceOf(File);
		expect(file.name).toBe("avatar.upload");
		expect(await file.text()).toBe("png");
	});
});
