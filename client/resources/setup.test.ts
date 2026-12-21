import { describe, expect, test } from "bun:test";

import { BASE_URL, ORIGIN } from "../../tests/helpers/recording-client";
import type { Fetcher } from "../core/types";
import { ReelVaultClient } from "../index";

/**
 * Transport pins for `setup.createAdmin` (`setup.get` is pinned with the other
 * public GETs): the `x-setup-token` header is the point of the call, so the
 * fetcher records the outgoing headers.
 */

function headerClient(response: unknown): { client: ReelVaultClient; seen: Array<{ url: string; headers: Headers }> } {
	const seen: Array<{ url: string; headers: Headers }> = [];
	const fetcher: Fetcher = (url, options) => {
		seen.push({ url, headers: new Headers(options.headers) });

		return Promise.resolve(Response.json(response));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), seen };
}

describe("setup createAdmin", () => {
	const body = { name: "Ada", email: "ada@example.com", password: "correct horse" };

	test("sends the setup token header when one is given", async () => {
		const { client, seen } = headerClient({ token: "access-1" });

		await client.setup.createAdmin(body, "setup-token-1");

		expect(seen).toHaveLength(1);
		expect(seen[0]?.url).toBe(`${BASE_URL}/setup`);
		expect(seen[0]?.headers.get("x-setup-token")).toBe("setup-token-1");
	});

	test("omits the setup token header when none is given", async () => {
		const { client, seen } = headerClient({ token: "access-1" });

		await client.setup.createAdmin(body);

		expect(seen).toHaveLength(1);
		expect(seen[0]?.headers.get("x-setup-token")).toBeNull();
	});
});
