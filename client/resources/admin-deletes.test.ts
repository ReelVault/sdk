import { describe, expect, expectTypeOf, test } from "bun:test";

import { BASE_URL, ORIGIN, type SentRequest } from "../../tests/helpers/recording-client";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

/**
 * The server answers these three deletes with 204 No Content, so the client
 * promises settle with nothing — there is no `{ success }` body to read. The
 * declared return stays honest (`Promise<void>`), pinned by `expectTypeOf`
 * below so a `SuccessResponse` return would fail `check-types`.
 */
function noContentClient(): { client: ReelVaultClient; sent: SentRequest[] } {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({ method: options.method ?? "GET", url, body: options.body ?? undefined });

		return Promise.resolve(new Response(null, { status: 204 }));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

describe("admin deletes answered 204", () => {
	test("delete resolves with nothing and sends DELETE to the user route", async () => {
		const { client, sent } = noContentClient();

		const result = await client.admin.users.delete("user-1");

		expectTypeOf(result).toEqualTypeOf<void>();
		expect(result).toBeUndefined();
		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/users/user-1`, body: undefined }]);
	});

	test("deleteProfile resolves with nothing and sends DELETE to the profile route", async () => {
		const { client, sent } = noContentClient();

		const result = await client.admin.users.deleteProfile("user-1", "profile-7");

		expectTypeOf(result).toEqualTypeOf<void>();
		expect(result).toBeUndefined();
		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/users/user-1/profiles/profile-7`, body: undefined }]);
	});

	test("deleteFile resolves with nothing and sends DELETE to the log-file route", async () => {
		const { client, sent } = noContentClient();

		const result = await client.admin.logs.deleteFile("app.log");

		expectTypeOf(result).toEqualTypeOf<void>();
		expect(result).toBeUndefined();
		expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/log-files/app.log`, body: undefined }]);
	});
});
