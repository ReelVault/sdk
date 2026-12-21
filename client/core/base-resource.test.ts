import { describe, expect, test } from "bun:test";

import { BaseResource } from "./base-resource";
import { TimeoutError } from "./errors";
import type { Fetcher, HeadersInput, RequestOptions, ResourceConfig } from "./types";

/**
 * The `RequestOptions` plumbing of `BaseResource`: per-request options reach
 * the transport through `_get`/`_post`/`_requestRaw`, an explicit transport
 * option wins over the per-request one, and explicit headers merge with the
 * per-request ones (the per-request ones winning).
 */

const ORIGIN = "http://reelvault.test";

interface TransportOptions {
	headers?: HeadersInput | undefined;
	signal?: AbortSignal | undefined;
	timeout?: number | undefined;
	skipRetry?: boolean | undefined;
	requestOptions?: RequestOptions | undefined;
}

class ProbeClient extends BaseResource {
	read(options: TransportOptions = {}): Promise<{ ok: boolean }> {
		return this._get<{ ok: boolean }>("/probe", options);
	}

	write(options: TransportOptions): Promise<{ ok: boolean }> {
		return this._post<{ ok: boolean }>("/probe", { ...options, body: { probe: true } });
	}

	raw(options: TransportOptions = {}): Promise<Response> {
		return this._requestRaw("/probe", options);
	}
}

interface Seen {
	headers: Headers;
}

function probeClient(respond: Fetcher): { client: ProbeClient; seen: Seen[] } {
	const seen: Seen[] = [];
	const config: ResourceConfig = {
		baseUrl: ORIGIN,
		fetcher: (url, options) => {
			seen.push({ headers: new Headers(options.headers) });

			return respond(url, options);
		},
		defaultHeaders: {},
		requestInterceptors: [],
		responseInterceptors: [],
		enableRetry: true,
		maxRetries: 3,
		timeout: 30_000,
		credentials: "same-origin",
	};

	return { client: new ProbeClient(config), seen };
}

const ok = () => Promise.resolve(Response.json({ ok: true }));

/** Answers only after a delay the per-request timeouts below race against. */
const delayed: Fetcher = () =>
	new Promise((resolve) => {
		setTimeout(() => resolve(Response.json({ ok: true })), 50);
	});

describe("requestOptions plumbing", () => {
	test("per-request headers reach the transport through _get and _requestRaw", async () => {
		const { client, seen } = probeClient(ok);

		await client.read({ requestOptions: { headers: { "x-probe": "get" } } });
		await client.raw({ requestOptions: { headers: { "x-probe": "raw" } } });

		expect(seen[0]?.headers.get("x-probe")).toBe("get");
		expect(seen[1]?.headers.get("x-probe")).toBe("raw");
	});

	test("per-request timeoutMs bounds the request, an explicit timeout wins over it", async () => {
		const { client } = probeClient(delayed);

		await expect(client.write({ skipRetry: true, requestOptions: { timeoutMs: 5 } })).rejects.toBeInstanceOf(TimeoutError);
		await expect(client.write({ skipRetry: true, timeout: 5_000, requestOptions: { timeoutMs: 5 } })).resolves.toEqual({ ok: true });
	});

	test("an explicit signal wins over the per-request signal, in both directions", async () => {
		const { client, seen } = probeClient(ok);
		const aborted = AbortSignal.abort();
		const fresh = new AbortController().signal;

		await expect(client.read({ signal: fresh, requestOptions: { signal: aborted } })).resolves.toEqual({ ok: true });
		await expect(client.read({ signal: aborted, requestOptions: { signal: fresh } })).rejects.toThrow();
		expect(seen).toHaveLength(1);
	});

	test("explicit headers merge with per-request headers, the per-request ones winning", async () => {
		const { client, seen } = probeClient(ok);

		await client.read({
			headers: { "x-call": "1", "X-Shared": "call" },
			requestOptions: { headers: { "x-shared": "request" } },
		});

		expect(seen[0]?.headers.get("x-call")).toBe("1");
		expect(seen[0]?.headers.get("x-shared")).toBe("request");
	});
});
