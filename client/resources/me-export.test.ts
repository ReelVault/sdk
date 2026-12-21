import { describe, expect, test } from "bun:test";

import type { Fetcher } from "../core/types";
import { ReelVaultClient, ReelVaultError } from "../index";

/** The export route streams bytes; the SDK must keep them and the download headers intact. */

const ORIGIN = "http://reelvault.test";
const EXPORT_URL = `${ORIGIN}/v1/me/watched-history/export`;

function exportResponse(bytes: Uint8Array<ArrayBuffer>, contentType: string, filename?: string): Response {
	const headers: Record<string, string> = { "content-type": contentType, "cache-control": "private, no-store" };
	if (filename !== undefined) headers["content-disposition"] = `attachment; filename="${filename}"`;

	return new Response(bytes, { headers });
}

describe("watch-history export", () => {
	test("sends a GET with the format and date bounds in the query", async () => {
		const sent: Array<{ method: string; url: string }> = [];
		const fetcher: Fetcher = (url, options) => {
			sent.push({ method: options.method ?? "GET", url });

			return Promise.resolve(exportResponse(new Uint8Array([1]), "text/csv", "history.csv"));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		await client.me.exportHistory({ format: "csv", from: "2026-10-01", to: "2026-10-31" });

		expect(sent).toHaveLength(1);
		expect(sent[0]?.method).toBe("GET");
		const url = new URL(sent[0]?.url ?? "");
		expect(url.pathname).toBe("/v1/me/watched-history/export");
		expect(url.searchParams.get("format")).toBe("csv");
		expect(url.searchParams.get("from")).toBe("2026-10-01");
		expect(url.searchParams.get("to")).toBe("2026-10-31");
	});

	test("omits query parameters the caller did not supply", async () => {
		const urls: string[] = [];
		const fetcher: Fetcher = (url) => {
			urls.push(url);

			return Promise.resolve(exportResponse(new Uint8Array([1]), "text/csv", "history.csv"));
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		await client.me.exportHistory();

		expect(urls).toEqual([EXPORT_URL]);
	});

	test("returns the content type and the download filename from the response headers", async () => {
		const fetcher: Fetcher = () => Promise.resolve(exportResponse(new Uint8Array([1]), "text/csv; charset=utf-8", "reelvault-history.csv"));
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		const result = await client.me.exportHistory({ format: "csv" });

		expect(result.contentType).toBe("text/csv; charset=utf-8");
		expect(result.filename).toBe("reelvault-history.csv");
	});

	test("prefers an RFC 5987 filename and falls back to the format when the header is absent", async () => {
		const fetcher: Fetcher = (url) => {
			const extended = url.includes("format=json");

			return Promise.resolve(
				new Response(new Uint8Array([1]), {
					headers: extended
						? {
								"content-type": "application/json",
								"content-disposition": "attachment; filename=plain.json; filename*=UTF-8''history%20export.json",
							}
						: { "content-type": "text/csv" },
				}),
			);
		};
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		const extended = await client.me.exportHistory({ format: "json" });
		const fallback = await client.me.exportHistory();

		expect(extended.filename).toBe("history export.json");
		expect(fallback.filename).toBe("watch-history.csv");
	});

	test("preserves the raw bytes, including ones that are not valid UTF-8", async () => {
		const bytes = new Uint8Array([0x00, 0x41, 0xff, 0x80, 0x0a]);
		const fetcher: Fetcher = () => Promise.resolve(exportResponse(bytes, "text/csv", "history.csv"));
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });

		const result = await client.me.exportHistory();

		expect(result.data).toBeInstanceOf(Uint8Array);
		expect([...result.data]).toEqual([...bytes]);
	});

	test("a non-success response rejects as a ReelVaultError with the request context", async () => {
		const fetcher: Fetcher = () =>
			Promise.resolve(
				Response.json({ statusCode: 400, code: "history.export_invalid_range", message: "Invalid date range" }, { status: 400 }),
			);
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher });
		const pending = client.me.exportHistory({ from: "bad-date" });

		await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
		await expect(pending).rejects.toMatchObject({
			status: 400,
			code: "history.export_invalid_range",
			method: "GET",
			url: `${EXPORT_URL}?from=bad-date`,
		});
	});
});
