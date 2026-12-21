import { describe, expect, expectTypeOf, test } from "bun:test";

import type { SeriesProgressTransferBody } from "../../common/admin-progress-transfer";
import type { AdminUser, AdminUserProfile, AdminUserSessionsPage } from "../../common/admin-users";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

/**
 * Transport pins for the admin user methods without a pin yet (`createProfile`,
 * `updateProfile`, `deleteProfile` are pinned in `contracts.test.ts`;
 * `listSessions` and the registration invites in `feature-contracts.test.ts`;
 * the deletes in `admin-deletes.test.ts`): a recording fetcher makes method, URL,
 * query and body the observable result, so a route regression fails here instead
 * of at a consumer.
 */

describe("admin users", () => {
	test("list sends its filters and projection as query values and types the rows by fields", async () => {
		const { client, sent } = recordingClient({
			data: [{ id: "u-1", email: "ann@example.com" }],
			page: 1,
			limit: 20,
			total: 1,
			totalPages: 1,
			hasMore: false,
		});

		const page = await client.admin.users.list({ page: 1, limit: 20, q: "ann", role: "admin", fields: "id,email" });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/users");
		expect(url.searchParams.get("page")).toBe("1");
		expect(url.searchParams.get("limit")).toBe("20");
		expect(url.searchParams.get("q")).toBe("ann");
		expect(url.searchParams.get("role")).toBe("admin");
		expect(url.searchParams.get("fields")).toBe("id,email");
		expectTypeOf(page.data).toEqualTypeOf<Array<{ id: string; email: string }>>();
	});

	test("list without a projection returns full user rows", async () => {
		const { client } = recordingClient();

		const page = await client.admin.users.list();

		expectTypeOf(page.data).toEqualTypeOf<AdminUser[]>();
	});

	test("get asks for include fragments only and keeps them in the type", async () => {
		const { client, sent } = recordingClient({ id: "u-1", profiles: [], sessions: { data: [] } });

		const result = await client.admin.users.get("u/1", { include: ["profiles", "sessions"] });

		const url = new URL(sent[0]?.url ?? "");
		expect(sent[0]?.method).toBe("GET");
		expect(url.pathname).toBe("/v1/admin/users/u%2F1");
		expect(url.searchParams.getAll("include")).toEqual(["profiles", "sessions"]);
		expect(url.searchParams.has("fields")).toBe(false);
		expectTypeOf(result.profiles).toEqualTypeOf<AdminUserProfile[] | undefined>();
		expectTypeOf(result.sessions).toEqualTypeOf<AdminUserSessionsPage | undefined>();
	});

	test("a user session is revoked through its encoded session route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.revokeSession("s/1");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/sessions/s%2F1`, body: undefined }]);
	});

	test("users sessions are revoked with the bulk body verbatim", async () => {
		const { client, sent } = recordingClient({
			dryRun: false,
			summary: { ok: 2, failed: 0, skipped: 0 },
			matched: 2,
			affected: 2,
			results: [],
		});

		await client.admin.users.bulkRevokeSessions({ ids: ["u-1", "u-2"], excludeSelf: true });

		expect(sent).toEqual([
			{ method: "POST", url: `${BASE_URL}/admin/sessions/bulk-revoke`, body: { ids: ["u-1", "u-2"], excludeSelf: true } },
		]);
	});

	test("a user is created with the create body verbatim", async () => {
		const { client, sent } = recordingClient({ id: "u-1" });

		await client.admin.users.create({ name: "Ann", email: "ann@example.com", password: "password-1", role: "user" });

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/users`,
				body: { name: "Ann", email: "ann@example.com", password: "password-1", role: "user" },
			},
		]);
	});

	test("a user update carries the session policy fields and null clears them", async () => {
		const { client, sent } = recordingClient({ id: "u-1", sessionLifetimeSeconds: 3600, sessionIdleSeconds: null });

		await client.admin.users.update("u/1", { banned: true, banReason: null, sessionLifetimeSeconds: 3600, sessionIdleSeconds: null });

		expect(sent).toEqual([
			{
				method: "PATCH",
				url: `${BASE_URL}/admin/users/u%2F1`,
				body: { banned: true, banReason: null, sessionLifetimeSeconds: 3600, sessionIdleSeconds: null },
			},
		]);
	});

	test("a user's password is set with a PUT to the password route", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.updatePassword("u/1", { newPassword: "new-password-1" });

		expect(sent).toEqual([{ method: "PUT", url: `${BASE_URL}/admin/users/u%2F1/password`, body: { newPassword: "new-password-1" } }]);
	});

	test("a user's profiles are read from the encoded user route", async () => {
		const { client, sent } = recordingClient([{ id: "p-1", userId: "u-1", name: "Kids" }]);

		const profiles = await client.admin.users.listProfiles("u/1");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/users/u%2F1/profiles`, body: undefined }]);
		expect(profiles[0]?.id).toBe("p-1");
	});
});

describe("admin user profile preferences", () => {
	test("a profile's preferences are read from the encoded user and profile route", async () => {
		const { client, sent } = recordingClient({ profileId: "p-1", theme: "dark" });

		const preferences = await client.admin.users.getProfilePreferences("u/1", "p/2");

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/users/u%2F1/profiles/p%2F2/preferences`, body: undefined }]);
		expect(preferences.theme).toBe("dark");
	});

	test("a profile's preferences are updated with the patch body verbatim", async () => {
		const { client, sent } = recordingClient({ profileId: "p-1", theme: "dark" });

		await client.admin.users.updateProfilePreferences("u/1", "p/2", { theme: "dark", autoplay: false });

		expect(sent).toEqual([
			{
				method: "PATCH",
				url: `${BASE_URL}/admin/users/u%2F1/profiles/p%2F2/preferences`,
				body: { theme: "dark", autoplay: false },
			},
		]);
	});

	test("a profile's preferences are reset with a DELETE of the preferences route", async () => {
		const { client, sent } = recordingClient({ profileId: "p-1" });

		await client.admin.users.resetProfilePreferences("u/1", "p/2");

		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/users/u%2F1/profiles/p%2F2/preferences`, body: undefined }]);
	});
});

describe("admin live activity", () => {
	test("the live activity is read from its route", async () => {
		const { client, sent } = recordingClient({ sessions: [] });

		await client.admin.users.getLiveActivity();

		expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/live-activity`, body: undefined }]);
	});

	test("a live stream is terminated by DELETE with its reason in the query and without one", async () => {
		const { client, sent } = recordingClient();

		await client.admin.users.terminateLiveStream("s/1", "maintenance");
		await client.admin.users.terminateLiveStream("s/2");

		expect(sent).toHaveLength(2);
		const [first, second] = [new URL(sent[0]?.url ?? ""), new URL(sent[1]?.url ?? "")];
		expect(sent[0]?.method).toBe("DELETE");
		expect(first.pathname).toBe("/v1/admin/live-activity/s%2F1");
		expect(first.searchParams.get("reason")).toBe("maintenance");
		expect(sent[1]?.method).toBe("DELETE");
		expect(second.pathname).toBe("/v1/admin/live-activity/s%2F2");
		expect(second.searchParams.has("reason")).toBe(false);
	});
});

describe("admin progress transfer", () => {
	const body = { sourceProfileId: "p-1", targetProfileId: "p-2", metadataId: "m-1", mode: "copy" as const };

	test("a progress transfer preview forces dryRun true over the body", async () => {
		const { client, sent } = recordingClient({ dryRun: true, counts: {} });

		await client.admin.users.previewProgressTransfer("u/1", body);

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/users/u%2F1/profiles/progress-transfer`,
				body: { ...body, dryRun: true },
			},
		]);
	});

	test("a progress transfer applies with dryRun false forced and refuses a dryRun in its body type", async () => {
		const { client, sent } = recordingClient({ applied: true, counts: {} });

		const result = await client.admin.users.transferProgress("u/1", body);

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/admin/users/u%2F1/profiles/progress-transfer`,
				body: { ...body, dryRun: false },
			},
		]);
		expectTypeOf(result.applied).toEqualTypeOf<true>();
		expectTypeOf<Parameters<typeof client.admin.users.transferProgress>[1]>().toEqualTypeOf<Omit<SeriesProgressTransferBody, "dryRun">>();
	});
});
