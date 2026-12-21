import { describe, expect, jest, test } from "bun:test";

import { ReelVaultClient } from "./app-client";
import { NetworkError, NotModifiedError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "./errors";
import { HttpClient } from "./http-client";
import { getRetryDelay, parseRetryAfter, sleep } from "./retry";
import type { ClientConfig, Fetcher, ResourceConfig } from "./types";

/**
 * Transport behavior every resource relies on: which failures are retried, how an expired
 * token is refreshed, what an aborted or malformed request reports, and how URLs are built.
 * A scripted fetcher plays the server.
 */

const ORIGIN = "http://reelvault.test";

// The client request-id shape the server accepts; anything else gets a server-generated id
// (reelvault/src/utils/http/request-id.utils.ts).
const SERVER_ACCEPTED_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

interface Sent {
	method: string;
	url: string;
	authorization: string | null;
	requestId: string | null;
}

/** Answers each request with the next scripted response (the last one repeats). */
function scriptedClient(responses: Array<() => Response>, config: Partial<ClientConfig> = {}) {
	const sent: Sent[] = [];
	const fetcher: Fetcher = (url, options) => {
		const headers = new Headers(options.headers);
		sent.push({
			method: options.method ?? "GET",
			url,
			authorization: headers.get("authorization"),
			requestId: headers.get("x-request-id"),
		});
		const next = responses[Math.min(sent.length - 1, responses.length - 1)];
		if (!next) throw new Error("no scripted response");

		return Promise.resolve(next());
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher, ...config }), sent };
}

const ok = () => Response.json({ statuses: [{ value: "Ended" }] });

/** The resolved configuration the client hands its transport, for tests that drive it directly. */
function transportConfig(): ResourceConfig {
	return {
		baseUrl: ORIGIN,
		fetcher: () => Promise.resolve(ok()),
		defaultHeaders: {},
		requestInterceptors: [],
		responseInterceptors: [],
		enableRetry: true,
		maxRetries: 3,
		timeout: 30_000,
		credentials: "same-origin",
	};
}

const unavailable = () => new Response("down", { status: 503 });
const unauthorized = () => Response.json({ statusCode: 401, code: "auth.session_invalid" }, { status: 401 });

describe("retries", () => {
	test("a read that hits a 503 is sent again and returns the later answer", async () => {
		const { client, sent } = scriptedClient([unavailable, ok]);

		const result = await client.catalog.getFilterOptions();

		expect(result.statuses).toEqual([{ value: "Ended" }]);
		expect(sent).toHaveLength(2);
	});

	test("a POST without an idempotency key is never sent twice, so a job is not queued twice", async () => {
		const { client, sent } = scriptedClient([unavailable, ok]);

		const outcome = await client.admin.sidecars.bulkRegenerateTrickplay({ scope: "titles", ids: ["t1"], force: false }).then(
			() => "resolved",
			(error: unknown) => (error instanceof ReelVaultError ? error.status : "other"),
		);

		expect(outcome).toBe(503);
		expect(sent).toHaveLength(1);
	});

	test("a POST carrying a default Idempotency-Key is retried after a 503, like a per-call key", async () => {
		const sentKeys: Array<string | null> = [];
		let sends = 0;
		const http = new HttpClient({
			...transportConfig(),
			defaultHeaders: { "idempotency-key": "boot-1" },
			fetcher: (_url, options) => {
				sends += 1;
				sentKeys.push(new Headers(options.headers).get("idempotency-key"));

				return Promise.resolve(sends === 1 ? unavailable() : Response.json({ saved: true }));
			},
		});

		await expect(http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) })).resolves.toEqual({ saved: true });
		expect(sends).toBe(2);
		expect(sentKeys).toEqual(["boot-1", "boot-1"]);
	});

	test("aborting while waiting for a retry rejects at once instead of after the back-off", async () => {
		const controller = new AbortController();
		const http = new HttpClient({
			...transportConfig(),
			fetcher: () => Promise.resolve(new Response("slow down", { status: 503, headers: { "retry-after": "20" } })),
		});

		const started = Date.now();
		const pending = http.request({ path: "/metadata/filter-options", signal: controller.signal }).then(
			() => "resolved",
			() => "rejected",
		);
		setTimeout(() => controller.abort(), 50);

		expect(await pending).toBe("rejected");
		expect(Date.now() - started).toBeLessThan(2_000);
	});

	test("a Retry-After longer than the old 30s cap is honored in full", () => {
		const delay = getRetryDelay(0, parseRetryAfter("120"));

		expect(delay).toBeGreaterThanOrEqual(120_000);
		expect(delay).toBeLessThan(120_250);
	});

	test("a Retry-After at the server's largest window (15 minutes) is honored in full, with no client cap", () => {
		const delay = getRetryDelay(0, 900_000);

		expect(delay).toBeGreaterThanOrEqual(900_000);
		expect(delay).toBeLessThan(900_250);
	});

	test("a Retry-After beyond the 32-bit setTimeout limit waits in chunks instead of resolving at once", async () => {
		const warnings: string[] = [];
		const onWarning = (warning: Error) => {
			warnings.push(warning.name);
		};
		process.on("warning", onWarning);

		try {
			const delay = getRetryDelay(0, parseRetryAfter("3000000"));

			expect(delay).toBeGreaterThan(2_147_483_647);

			const controller = new AbortController();
			let settled = "pending";
			const pending = sleep(delay, controller.signal).then(
				() => {
					settled = "resolved";
				},
				() => {
					settled = "rejected";
				},
			);
			setTimeout(() => controller.abort(), 80);

			// A single oversized setTimeout would overflow to 1 ms and resolve
			// long before the abort; a chunked wait is still pending here and
			// then rejects with the abort instead of resolving.
			await new Promise<void>((resolve) => {
				setTimeout(resolve, 20);
			});
			expect(settled).toBe("pending");

			await pending;
			expect(settled).toBe("rejected");
		} finally {
			process.removeListener("warning", onWarning);
		}

		expect(warnings).toEqual([]);
	});

	test("a stream body is not resent after a retryable failure, but a byte body is", async () => {
		let streamSends = 0;
		const streamHttp = new HttpClient({
			...transportConfig(),
			fetcher: () => {
				streamSends += 1;

				return Promise.resolve(unavailable());
			},
		});

		await expect(streamHttp.request({ method: "PUT", path: "/upload", body: new ReadableStream<Uint8Array>() })).rejects.toMatchObject({
			status: 503,
		});
		expect(streamSends).toBe(1);

		let byteSends = 0;
		const byteHttp = new HttpClient({
			...transportConfig(),
			fetcher: () => {
				byteSends += 1;

				return Promise.resolve(byteSends === 1 ? unavailable() : Response.json({ saved: true }));
			},
		});

		await expect(byteHttp.request({ method: "PUT", path: "/upload", body: new Uint8Array([1, 2, 3]) })).resolves.toEqual({ saved: true });
		expect(byteSends).toBe(2);
	});
});

describe("stream request bodies", () => {
	test("a stream body is sent with duplex half, a byte body without it", async () => {
		const duplexes: unknown[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (_url, init) => {
				duplexes.push(Reflect.get(init, "duplex"));
				return Promise.resolve(ok());
			},
		});

		await http.request({ method: "PUT", path: "/upload", body: new ReadableStream<Uint8Array>() });
		await http.request({ method: "PUT", path: "/upload", body: new Uint8Array([1, 2, 3]) });

		expect(duplexes).toEqual(["half", undefined]);
	});
});

describe("token refresh", () => {
	test("two requests rejected with 401 share one refresh and are resent with the new token", async () => {
		let refreshes = 0;
		const { client, sent } = scriptedClient([unauthorized, unauthorized, ok, ok], {
			accessToken: "old",
			onTokenExpired: () => {
				refreshes += 1;

				return Promise.resolve("new");
			},
		});

		await Promise.all([client.catalog.getFilterOptions(), client.metadata.list({ limit: 1 })]);

		expect(refreshes).toBe(1);
		expect(sent.slice(2).map((request) => request.authorization)).toEqual(["Bearer new", "Bearer new"]);
	});

	test("a stream body is not resent after a token refresh", async () => {
		let sends = 0;
		let refreshes = 0;
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			onTokenExpired: () => {
				refreshes += 1;

				return Promise.resolve("new");
			},
			fetcher: () => {
				sends += 1;

				return Promise.resolve(unauthorized());
			},
		});

		await expect(http.request({ method: "PUT", path: "/upload", body: new ReadableStream<Uint8Array>() })).rejects.toMatchObject({
			status: 401,
		});
		expect(sends).toBe(1);
		expect(refreshes).toBe(1);
	});

	test("a refresher that throws does not block every later refresh", async () => {
		let calls = 0;
		const { client } = scriptedClient([unauthorized, unauthorized, ok], {
			accessToken: "old",
			onTokenExpired: () => {
				calls += 1;
				if (calls === 1) throw new Error("identity provider down");

				return "fresh";
			},
		});

		const first = await client.catalog.getFilterOptions().then(
			() => "resolved",
			() => "rejected",
		);
		const second = await client.catalog.getFilterOptions();

		expect(first).toBe("rejected");
		expect(second.statuses).toEqual([{ value: "Ended" }]);
		expect(calls).toBe(2);
	});

	test("a failed refresh is attached as the cause of the 401", async () => {
		const refreshError = new Error("identity provider down");
		const { client } = scriptedClient([unauthorized], {
			accessToken: "old",
			onTokenExpired: () => {
				throw refreshError;
			},
		});

		const failure = await client.catalog.getFilterOptions().then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
		expect(failure.cause).toBe(refreshError);
	});

	test("the refresher receives the caller's signal, and its abort reason becomes the 401 cause", async () => {
		const controller = new AbortController();
		const reason = new Error("caller gave up");
		let seenSignal: AbortSignal | undefined;
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			maxRetries: 0,
			onTokenExpired: (signal) => {
				seenSignal = signal;

				return new Promise<string>((_resolve, reject) => {
					signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
				});
			},
			fetcher: () => Promise.resolve(unauthorized()),
		});

		const pending = http.request({ path: "/me", signal: controller.signal }).then(
			() => null,
			(error: unknown) => error,
		);
		setTimeout(() => controller.abort(reason), 25);
		const failure = await pending;

		expect(seenSignal).toBe(controller.signal);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
		expect(failure.cause).toBe(reason);
	});

	test("aborting a signal substituted by an interceptor while a 401 refresh waits abandons the refresh with its reason as the cause, and the caller's own signal no longer governs", async () => {
		const caller = new AbortController();
		const substituted = new AbortController();
		const reason = new Error("interceptor cancelled the refresh wait");
		let seenSignal: AbortSignal | undefined;
		let announceRefresh!: () => void;
		const refreshStarted = new Promise<void>((resolve) => {
			announceRefresh = resolve;
		});
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			maxRetries: 0,
			onTokenExpired: (signal) => {
				seenSignal = signal;
				announceRefresh();

				return new Promise<string>(() => {
					/* never settles: the refresh stays in flight until the substituted signal abandons it */
				});
			},
			requestInterceptors: [(url, options) => ({ url, options: { ...options, signal: substituted.signal } })],
			fetcher: () => Promise.resolve(unauthorized()),
		});

		let settled = false;
		const pending = http.request({ path: "/me", signal: caller.signal }).then(
			() => {
				settled = true;

				return null;
			},
			(error: unknown) => {
				settled = true;

				return error;
			},
		);
		await refreshStarted;
		expect(seenSignal).toBe(substituted.signal);

		caller.abort(new Error("caller cancellation the interceptor replaced"));
		await new Promise((resolve) => {
			setTimeout(resolve, 50);
		});
		expect(settled).toBe(false);

		substituted.abort(reason);
		const failure = await pending;
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
		expect(failure.cause).toBe(reason);
	});

	test("aborting a signal substituted by an interceptor while a retry backoff waits rejects with its reason instead of waiting it out", async () => {
		const caller = new AbortController();
		const substituted = new AbortController();
		const reason = new Error("interceptor cancelled the retry wait");
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, signal: substituted.signal } })],
			fetcher: () => Promise.resolve(new Response("slow down", { status: 503, headers: { "retry-after": "20" } })),
		});

		const started = Date.now();
		const pending = http.request({ path: "/metadata/filter-options", signal: caller.signal }).then(
			() => "resolved",
			(error: unknown) => error,
		);
		setTimeout(() => substituted.abort(reason), 50);

		expect(await pending).toBe(reason);
		expect(Date.now() - started).toBeLessThan(2_000);
	});

	test("a POST an interceptor sends as PUT is retried after a 503: the effective method governs the retry decision", async () => {
		const sentMethods: Array<string | undefined> = [];
		let sends = 0;
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			fetcher: (_url, options) => {
				sends += 1;
				sentMethods.push(options.method);

				return Promise.resolve(sends === 1 ? unavailable() : Response.json({ saved: true }));
			},
		});

		await expect(http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) })).resolves.toEqual({ saved: true });
		expect(sentMethods).toEqual(["PUT", "PUT"]);
	});

	test("a GET an interceptor sends as POST is not retried after a 503, and the error reports the method sent", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "POST" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(unavailable());
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["POST"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 503, method: "POST" });
	});

	test("an error response reports the method sent when an interceptor substituted it", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(Response.json({ message: "bad job" }, { status: 422 }));
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["PUT"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 422, method: "PUT" });
	});

	test("a network failure reports the method sent when an interceptor substituted it, like the HTTP errors", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			fetcher: () => Promise.reject(new TypeError("down")),
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(NetworkError);
		expect(failure).toMatchObject({ method: "PUT", attempt: 0 });
	});

	test("a 304 reports the method sent when an interceptor substituted it", async () => {
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "POST" } })],
			fetcher: () => Promise.resolve(new Response(null, { status: 304, headers: { etag: "v1" } })),
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(NotModifiedError);
		expect(failure).toMatchObject({ method: "POST" });
	});

	test("an invalid JSON body on a 200 reports the method sent and the attempt, like every other transport error", async () => {
		const sentMethods: Array<string | undefined> = [];
		let sends = 0;
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			fetcher: (_url, options) => {
				sends += 1;
				sentMethods.push(options.method);

				return Promise.resolve(
					sends === 1 ? unavailable() : new Response("{bad json", { status: 200, headers: { "content-type": "application/json" } }),
				);
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["PUT", "PUT"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 200, method: "PUT", attempt: 1 });
		expect((failure as ReelVaultError).message).toContain("(PUT http://reelvault.test/v1/jobs)");
	});

	test("an invalid JSON body on a plain GET reports GET and attempt 0", async () => {
		const http = new HttpClient({
			...transportConfig(),
			fetcher: () => Promise.resolve(new Response("{bad json", { status: 200, headers: { "content-type": "application/json" } })),
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 200, method: "GET", attempt: 0 });
	});

	test("an HTTP error reports the URL sent when an interceptor rewrote it, like the network errors", async () => {
		const sentUrls: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url: url.replace("/v1/jobs", "/v1/rewritten"), options })],
			fetcher: (url) => {
				sentUrls.push(url);

				return Promise.resolve(Response.json({ message: "bad job" }, { status: 422 }));
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentUrls).toEqual([`${ORIGIN}/v1/rewritten`]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 422, method: "POST", attempt: 0, url: `${ORIGIN}/v1/rewritten` });
		expect((failure as ReelVaultError).message).toContain(`(POST ${ORIGIN}/v1/rewritten)`);
		expect((failure as ReelVaultError).toJSON()).toMatchObject({ url: `${ORIGIN}/v1/rewritten` });
	});

	test("an invalid JSON body on a 200 reports the URL sent when an interceptor rewrote it", async () => {
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url: url.replace("/v1/jobs", "/v1/rewritten"), options })],
			fetcher: () => Promise.resolve(new Response("{bad json", { status: 200, headers: { "content-type": "application/json" } })),
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 200, method: "POST", attempt: 0, url: `${ORIGIN}/v1/rewritten` });
	});

	test("a 304 reports the URL sent when an interceptor rewrote it", async () => {
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url: url.replace("/v1/me", "/v1/rewritten"), options })],
			fetcher: () => Promise.resolve(new Response(null, { status: 304, headers: { etag: "v1" } })),
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(NotModifiedError);
		expect(failure).toMatchObject({ method: "GET", attempt: 0, url: `${ORIGIN}/v1/rewritten` });
	});

	test("a network failure reports the URL sent when an interceptor rewrote it, like the HTTP errors", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			requestInterceptors: [(url, options) => ({ url: url.replace("/v1/jobs", "/v1/rewritten"), options })],
			fetcher: () => Promise.reject(new TypeError("down")),
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(NetworkError);
		expect(failure).toMatchObject({ method: "POST", attempt: 0, url: `${ORIGIN}/v1/rewritten` });
	});

	test("a lower-case put an interceptor substitutes is retried like PUT and reported as PUT", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 1,
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "put" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(unavailable());
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["PUT", "PUT"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 503, method: "PUT", attempt: 1 });
	});

	test("a lower-case post an interceptor substitutes is not retried and is reported as POST", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "post" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(unavailable());
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["POST"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 503, method: "POST", attempt: 0 });
	});

	test("a network failure reports the upper-case form of a lower-case method an interceptor substituted", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "put" } })],
			fetcher: () => Promise.reject(new TypeError("down")),
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(NetworkError);
		expect(failure).toMatchObject({ method: "PUT", attempt: 0 });
	});

	test("a non-standard method an interceptor substitutes is reported as sent, not upper-cased", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "purge" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(Response.json({ message: "bad job" }, { status: 422 }));
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["purge"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 422, method: "purge" });
	});

	test("a method an interceptor omits is the spec's own on the wire, and the error reports it", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [
				(url, options) => ({
					url,
					options: { headers: options.headers ?? {}, body: options.body ?? null, signal: options.signal ?? null },
				}),
			],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(unavailable());
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["POST"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 503, method: "POST", attempt: 0 });
		expect((failure as ReelVaultError).message).toContain("(POST http://reelvault.test/v1/jobs)");
	});

	test("a network failure after an interceptor omits the method reports the spec's method on the wire, like the HTTP error", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [
				(url, options) => ({
					url,
					options: { headers: options.headers ?? {}, body: options.body ?? null, signal: options.signal ?? null },
				}),
			],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.reject(new TypeError("down"));
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["POST"]);
		expect(failure).toBeInstanceOf(NetworkError);
		expect(failure).toMatchObject({ method: "POST", attempt: 0 });
		expect((failure as NetworkError).toJSON()).toMatchObject({ method: "POST", attempt: 0 });
	});

	test("an empty method an interceptor substitutes is the spec's own on the wire, not the platform's GET", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.resolve(Response.json({ message: "bad job" }, { status: 422 }));
			},
		});

		const failure = await http.request({ method: "PUT", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["PUT"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		expect(failure).toMatchObject({ status: 422, method: "PUT", attempt: 0 });
	});

	test("a network failure after retries reports the method sent and the last attempt", async () => {
		const sentMethods: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 2,
			requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			fetcher: (_url, options) => {
				sentMethods.push(options.method);

				return Promise.reject(new TypeError("down"));
			},
		});

		const failure = await http.request({ method: "POST", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentMethods).toEqual(["PUT", "PUT", "PUT"]);
		expect(failure).toBeInstanceOf(NetworkError);
		expect(failure).toMatchObject({ method: "PUT", attempt: 2 });
		expect((failure as NetworkError).toJSON()).toMatchObject({ method: "PUT", attempt: 2 });
	});

	test("a timeout after retries reports the method sent and the last attempt", async () => {
		let sends = 0;
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 2,
			fetcher: (_url, options) => {
				sends += 1;

				return new Promise<Response>((_resolve, reject) => {
					options.signal?.addEventListener("abort", () => reject(new Error("down")));
				});
			},
		});

		const failure = await http.request({ method: "PUT", path: "/jobs", body: JSON.stringify({ title: "t1" }), timeout: 30 }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sends).toBe(3);
		expect(failure).toBeInstanceOf(TimeoutError);
		expect(failure).toMatchObject({ method: "PUT", attempt: 2, timeout: 30 });
		expect((failure as TimeoutError).toJSON()).toMatchObject({ method: "PUT", attempt: 2, timeout: 30 });
	});

	test("a timeout preserves a string rejection as its cause, like the network branch of the same send", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			fetcher: (_url, options) =>
				new Promise<Response>((_resolve, reject) => {
					options.signal?.addEventListener("abort", () => reject("down-string"));
				}),
		});

		const failure = await http.request({ method: "PUT", path: "/jobs", body: JSON.stringify({ title: "t1" }), timeout: 30 }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(TimeoutError);
		expect(failure).toMatchObject({ method: "PUT", attempt: 0, timeout: 30 });
		const cause = (failure as TimeoutError).cause;
		expect(cause).toBeInstanceOf(Error);
		expect(cause instanceof Error ? cause.message : undefined).toBe("down-string");
	});

	test("a timeout preserves a non-string rejection as an Unknown error cause instead of dropping it", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			fetcher: (_url, options) =>
				new Promise<Response>((_resolve, reject) => {
					options.signal?.addEventListener("abort", () => reject({ code: "socket" }));
				}),
		});

		const failure = await http.request({ method: "PUT", path: "/jobs", body: JSON.stringify({ title: "t1" }), timeout: 30 }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(TimeoutError);
		const cause = (failure as TimeoutError).cause;
		expect(cause).toBeInstanceOf(Error);
		expect(cause instanceof Error ? cause.message : undefined).toBe("Unknown error");
	});

	test("a network failure preserves a string rejection as its cause, like the timeout branch", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			fetcher: () => Promise.reject("down-string"),
		});

		const failure = await http.request({ method: "PUT", path: "/jobs", body: JSON.stringify({ title: "t1" }) }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(NetworkError);
		expect(failure).toMatchObject({ method: "PUT", attempt: 0 });
		const cause = (failure as NetworkError).cause;
		expect(cause).toBeInstanceOf(Error);
		expect(cause instanceof Error ? cause.message : undefined).toBe("down-string");
	});

	test("a refresher that never settles fails at the request timeout and the next request refreshes again", async () => {
		const sent: Array<string | null> = [];
		let refreshes = 0;
		let releaseAbandoned!: (token: string) => void;
		const abandoned = new Promise<string>((resolve) => {
			releaseAbandoned = resolve;
		});
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			maxRetries: 0,
			onTokenExpired: () => {
				refreshes += 1;

				return refreshes === 1 ? abandoned : "fresh";
			},
			fetcher: (_url, options) => {
				sent.push(new Headers(options.headers).get("authorization"));
				const respond = sent.length === 3 ? ok : unauthorized;

				return Promise.resolve(respond());
			},
		});

		const failure = await http.request({ path: "/me", timeout: 30 }).then(
			() => null,
			(error: unknown) => error,
		);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
		expect(failure.cause).toBeInstanceOf(TimeoutError);
		if (failure.cause instanceof TimeoutError) {
			expect(failure.cause.timeout).toBe(30);
			expect(failure.cause).toMatchObject({ method: "GET", attempt: 0 });
		}

		// The abandoned refresher settles late: its token is ignored, not adopted.
		releaseAbandoned("late-token");
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});

		await expect(http.request({ path: "/me", timeout: 30 })).resolves.toEqual({ statuses: [{ value: "Ended" }] });
		expect(refreshes).toBe(2);
		expect(sent).toEqual(["Bearer old", "Bearer old", "Bearer fresh"]);
	});

	test("a refresh timeout reports the URL sent when an interceptor rewrote it, on the 401 and its cause alike", async () => {
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			maxRetries: 0,
			onTokenExpired: () =>
				new Promise<string>(() => {
					/* never settles: the refresh stays in flight until the request timeout abandons it */
				}),
			requestInterceptors: [(url, options) => ({ url: url.replace("/v1/me", "/v1/rewritten"), options })],
			fetcher: () => Promise.resolve(unauthorized()),
		});

		const failure = await http.request({ path: "/me", timeout: 30 }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
		expect(failure.url).toBe(`${ORIGIN}/v1/rewritten`);
		expect(failure.cause).toBeInstanceOf(TimeoutError);
		if (failure.cause instanceof TimeoutError) {
			expect(failure.cause.timeout).toBe(30);
			expect(failure.cause.url).toBe(`${ORIGIN}/v1/rewritten`);
		}
	});

	test("aborting the first caller fails every waiter sharing its refresh with the same cause", async () => {
		const leader = new AbortController();
		const waiter = new AbortController();
		const reason = new Error("leader cancelled");
		let refreshes = 0;
		let announceRefresh!: () => void;
		const refreshStarted = new Promise<void>((resolve) => {
			announceRefresh = resolve;
		});
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			maxRetries: 0,
			onTokenExpired: (signal) => {
				refreshes += 1;
				announceRefresh();

				return new Promise<string>((_resolve, reject) => {
					signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
				});
			},
			fetcher: () => Promise.resolve(unauthorized()),
		});

		const first = http.request({ path: "/first", signal: leader.signal }).then(
			() => null,
			(error: unknown) => error,
		);
		const second = http.request({ path: "/second", signal: waiter.signal }).then(
			() => null,
			(error: unknown) => error,
		);
		await refreshStarted;
		// Let the second request reach the shared refresh before the leader aborts.
		await new Promise((resolve) => {
			setTimeout(resolve, 0);
		});
		leader.abort(reason);

		const [firstFailure, secondFailure] = await Promise.all([first, second]);
		expect(refreshes).toBe(1);
		for (const failure of [firstFailure, secondFailure]) {
			expect(failure).toBeInstanceOf(ReelVaultError);
			if (!(failure instanceof ReelVaultError)) continue;
			expect(failure.status).toBe(401);
			expect(failure.cause).toBe(reason);
		}
	});
});

describe("client construction", () => {
	/** The failure `attempt` throws, or `undefined` when it (wrongly) succeeds. */
	function capture(attempt: () => unknown): unknown {
		try {
			attempt();
		} catch (error) {
			return error;
		}

		return undefined;
	}

	test("a missing baseUrl is a validation error on ReelVaultClient, for an empty value and an absent config alike", () => {
		const emptyFailure = capture(() => new ReelVaultClient({ baseUrl: "" }));
		expect(emptyFailure).toBeInstanceOf(ReelVaultValidationError);
		if (emptyFailure instanceof ReelVaultValidationError) {
			expect(emptyFailure.errors).toEqual([{ path: "baseUrl", message: "baseUrl is required", value: undefined }]);
		}

		const absentFailure = capture(() => new ReelVaultClient(undefined));
		expect(absentFailure).toBeInstanceOf(ReelVaultValidationError);
		if (absentFailure instanceof ReelVaultValidationError) {
			expect(absentFailure.errors).toEqual([{ path: "baseUrl", message: "baseUrl is required", value: undefined }]);
		}
	});

	test("a functional baseUrl resolving to an empty or non-absolute value refuses as a baseUrl validation error, async and sync, without sending", async () => {
		const badBases: Array<string | (() => string)> = [
			() => "",
			() => "   ",
			() => "not a url",
			() => "/relative",
			() => undefined as unknown as string,
			() => null as unknown as string,
			() => 42 as unknown as string,
			"not a url",
		];

		for (const baseUrl of badBases) {
			let sends = 0;
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: () => {
					sends += 1;

					return Promise.resolve(ok());
				},
			});

			const failure = await client.metadata.get("x").then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL" }]);
			}
			expect(() => client.images.getUrl("x")).toThrow(ReelVaultValidationError);
			expect(() => client.events.getWebSocketUrl()).toThrow(ReelVaultValidationError);
			expect(sends).toBe(0);
		}
	});

	test("a baseUrl padded with surrounding whitespace uses the trimmed address, async and sync alike", async () => {
		for (const baseUrl of [
			" http://reelvault.test ",
			() => " http://reelvault.test ",
			"http://reelvault.test/ ",
			"\thttp://reelvault.test\n",
		]) {
			const sent: string[] = [];
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: (url) => {
					sent.push(String(url));

					return Promise.resolve(ok());
				},
			});

			await client.metadata.get("x");
			expect(sent).toEqual([`${ORIGIN}/v1/metadata/x`]);
			expect(client.images.getUrl("x")).toBe(`${ORIGIN}/v1/images/x`);
			expect(client.events.getWebSocketUrl()).toBe("ws://reelvault.test/v1/events/ws?compact=1");
		}
	});

	test("a baseUrl padded with C0 controls the parser trims uses the trimmed address, async and sync alike", async () => {
		for (const baseUrl of ["http://reelvault.test\x02", "\x01http://reelvault.test", () => "http://reelvault.test\x1f"]) {
			const sent: string[] = [];
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: (url) => {
					sent.push(String(url));

					return Promise.resolve(ok());
				},
			});

			await client.metadata.get("x");
			expect(sent).toEqual([`${ORIGIN}/v1/metadata/x`]);
			expect(client.images.getUrl("x")).toBe(`${ORIGIN}/v1/images/x`);
			expect(client.events.getWebSocketUrl()).toBe("ws://reelvault.test/v1/events/ws?compact=1");
		}
	});

	test("a baseUrl with internal controls, whitespace, a query, a fragment or a backslash refuses as a baseUrl validation error, async and sync, without sending", async () => {
		const badBases = [
			"http://reel\tvault.test",
			"http://reel\nvault.test",
			"http://reel\rvault.test",
			`${ORIGIN}/reel vault`,
			`${ORIGIN}?x=1`,
			`${ORIGIN}#frag`,
			`${ORIGIN}\\prefix`,
			"http://reelvault.test\u200b",
		];

		for (const baseUrl of badBases) {
			let sends = 0;
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: () => {
					sends += 1;

					return Promise.resolve(ok());
				},
			});

			const failure = await client.metadata.get("x").then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL" }]);
			}
			expect(() => client.images.getUrl("x")).toThrow(ReelVaultValidationError);
			expect(() => client.events.getWebSocketUrl()).toThrow(ReelVaultValidationError);
			expect(sends).toBe(0);
		}
	});

	test("a baseUrl with zero-width, bidi, non-BMP or IDNA-dropped characters refuses as a baseUrl validation error, async and sync, without sending", async () => {
		const badBases = [
			`${ORIGIN}/\u200c`,
			`${ORIGIN}/\u200d`,
			`${ORIGIN}/\u2066`,
			`${ORIGIN}/\u2067`,
			`${ORIGIN}/\u2068`,
			`${ORIGIN}/\u2069`,
			`${ORIGIN}/\u061c`,
			`${ORIGIN}/\u{1d173}`,
			"http://reel\u00advault.test",
			"http://reel\u034fvault.test",
			"http://reel\u3164vault.test",
			`${ORIGIN}/\ud800`,
		];

		for (const baseUrl of badBases) {
			let sends = 0;
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: () => {
					sends += 1;

					return Promise.resolve(ok());
				},
			});

			const failure = await client.metadata.get("x").then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL" }]);
			}
			expect(() => client.images.getUrl("x")).toThrow(ReelVaultValidationError);
			expect(() => client.events.getWebSocketUrl()).toThrow(ReelVaultValidationError);
			expect(sends).toBe(0);
		}
	});

	test("a baseUrl is normalized once by the URL parser, so async requests and sync links share one address", async () => {
		for (const baseUrl of ["HTTPS://Media.Example.ORG:443/a/../reelvault/", "https://media.example.org/a/%2e%2e/reelvault///"]) {
			const sent: string[] = [];
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: (url) => {
					sent.push(String(url));

					return Promise.resolve(ok());
				},
			});

			await client.metadata.get("x");
			expect(sent).toEqual(["https://media.example.org/reelvault/v1/metadata/x"]);
			expect(client.images.getUrl("x")).toBe("https://media.example.org/reelvault/v1/images/x");
			expect(client.events.getWebSocketUrl()).toBe("wss://media.example.org/reelvault/v1/events/ws?compact=1");
		}
	});

	test("a non-http(s) baseUrl refuses as a baseUrl validation error, async and sync, without sending", async () => {
		for (const baseUrl of ["ftp://reelvault.test", "file:///reelvault", "ws://reelvault.test"]) {
			let sends = 0;
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: () => {
					sends += 1;

					return Promise.resolve(ok());
				},
			});

			const failure = await client.metadata.get("x").then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			expect(() => client.images.getUrl("x")).toThrow(ReelVaultValidationError);
			expect(() => client.events.getWebSocketUrl()).toThrow(ReelVaultValidationError);
			expect(sends).toBe(0);
		}
	});

	test("a baseUrl carrying userinfo refuses as a baseUrl validation error, async and sync, without leaking credentials", async () => {
		for (const baseUrl of [
			"https://user:pass@reelvault.test",
			"https://user@reelvault.test",
			"https://:pass@reelvault.test",
			() => "https://user:pass@reelvault.test",
		]) {
			let sends = 0;
			const client = new ReelVaultClient({
				baseUrl,
				fetcher: () => {
					sends += 1;

					return Promise.resolve(ok());
				},
			});

			const failure = await client.metadata.get("x").then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) {
				expect(failure.errors).toMatchObject([{ path: "baseUrl", message: "baseUrl must be a non-empty absolute URL" }]);
				expect(failure.errors[0]?.value).toBeUndefined();
			}
			// The refusal never echoes the base, so a serialized error (what a logger writes) cannot carry the password.
			expect(JSON.stringify(failure)).not.toContain("pass");
			let syncFailure: unknown;
			try {
				client.images.getUrl("x");
			} catch (error) {
				syncFailure = error;
			}
			expect(syncFailure).toBeInstanceOf(ReelVaultValidationError);
			expect(JSON.stringify(syncFailure)).not.toContain("pass");
			expect(() => client.images.getUrl("x")).toThrow(ReelVaultValidationError);
			expect(() => client.events.getWebSocketUrl()).toThrow(ReelVaultValidationError);
			expect(sends).toBe(0);
		}
	});

	test("a functional baseUrl switching between origins uses each resolved address", async () => {
		let current = "http://one.test";
		const sent: string[] = [];
		const client = new ReelVaultClient({
			baseUrl: () => current,
			fetcher: (url) => {
				sent.push(String(url));

				return Promise.resolve(ok());
			},
		});

		await client.metadata.get("x");
		current = "http://two.test";
		await client.metadata.get("x");

		expect(sent).toEqual(["http://one.test/v1/metadata/x", "http://two.test/v1/metadata/x"]);
		expect(client.images.getUrl("x")).toBe("http://two.test/v1/images/x");
		expect(client.events.getWebSocketUrl()).toBe("ws://two.test/v1/events/ws?compact=1");
	});

	test("a baseUrl getter that throws its own error propagates that error unchanged, async and sync", async () => {
		const boom = new Error("no server selected");
		const client = new ReelVaultClient({
			baseUrl: () => {
				throw boom;
			},
			fetcher: () => Promise.resolve(ok()),
		});

		await expect(client.metadata.get("x")).rejects.toBe(boom);
		expect(() => client.images.getUrl("x")).toThrow(boom);
	});

	test("an upload with a negative timeoutMs refuses the timeout itself even when the resolved base is broken", async () => {
		const client = new ReelVaultClient({
			baseUrl: () => undefined as unknown as string,
			fetcher: () => Promise.resolve(ok()),
		});

		const failure = await client.admin.pluginUpload
			.installPluginArchive(new File(["zip"], "plugin.zip"), undefined, { timeoutMs: -1 })
			.then(
				() => null,
				(error: unknown) => error,
			);

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		if (failure instanceof ReelVaultValidationError) {
			expect(failure.errors).toEqual([{ path: "timeoutMs", message: "Upload timeoutMs must not be negative", value: -1 }]);
			expect(failure.method).toBe("POST");
			expect(failure.url).toBeUndefined();
		}
	});

	test("a direct HttpClient without a baseUrl is refused by the same validation error from its constructor", () => {
		const emptyFailure = capture(() => new HttpClient({ ...transportConfig(), baseUrl: "" }));
		expect(emptyFailure).toBeInstanceOf(ReelVaultValidationError);
		if (emptyFailure instanceof ReelVaultValidationError) {
			expect(emptyFailure.errors).toMatchObject([{ path: "baseUrl" }]);
		}

		expect(() => new HttpClient(undefined)).toThrow(ReelVaultValidationError);
	});
});

describe("error serialization", () => {
	test("NetworkError, TimeoutError and ReelVaultError serialize their cause; a nested SDK cause goes through its own toJSON", () => {
		const root = new Error("socket reset");

		const network = new NetworkError("net failed", `${ORIGIN}/v1/x`, root, "PUT", 2);
		expect(network.toJSON()).toMatchObject({
			name: "NetworkError",
			cause: { name: "Error", message: "socket reset" },
		});
		expect(JSON.stringify(network)).toContain('"message":"socket reset"');

		const timeout = new TimeoutError(`${ORIGIN}/v1/x`, 30, root, { method: "PUT", attempt: 1 });
		expect(timeout.toJSON().cause).toEqual({ name: "Error", message: "socket reset" });

		const invalidJson = new ReelVaultError(
			200,
			"OK",
			{ broken: true },
			`${ORIGIN}/v1/x`,
			undefined,
			{ method: "GET", attempt: 0 },
			new SyntaxError("Unexpected token"),
		);
		expect(invalidJson.toJSON().cause).toEqual({ name: "SyntaxError", message: "Unexpected token" });

		const inner = new TimeoutError(`${ORIGIN}/v1/y`, 5, root, { method: "POST", attempt: 0 });
		const outer = new ReelVaultError(
			401,
			"Unauthorized",
			{ code: "auth.session_invalid" },
			`${ORIGIN}/v1/x`,
			undefined,
			{ method: "GET" },
			inner,
		);
		expect(outer.toJSON()).toMatchObject({
			code: "auth.session_invalid",
			cause: { name: "TimeoutError", timeout: 5, cause: { name: "Error", message: "socket reset" } },
		});
		expect(JSON.stringify(outer)).toContain('"code":"auth.session_invalid"');
	});

	test("an error without a cause serializes no cause field", () => {
		expect(new NetworkError("net failed", `${ORIGIN}/v1/x`).toJSON()).not.toHaveProperty("cause");
		expect(new TimeoutError(`${ORIGIN}/v1/x`, 30).toJSON()).not.toHaveProperty("cause");
		expect(new ReelVaultError(503, "Down", null, `${ORIGIN}/v1/x`).toJSON()).not.toHaveProperty("cause");
		expect(JSON.stringify(new NetworkError("net failed", `${ORIGIN}/v1/x`))).not.toContain('"cause"');
	});

	test("a cyclic cause chain serializes the looping link as a leaf instead of recursing forever", () => {
		const selfCaused = new NetworkError("net failed", `${ORIGIN}/v1/x`);
		selfCaused.cause = selfCaused;
		expect(selfCaused.toJSON().cause).toEqual({ name: "NetworkError", message: "net failed" });
		expect(() => JSON.stringify(selfCaused)).not.toThrow();
		expect(JSON.stringify(selfCaused)).toContain('"message":"net failed"');

		const first = new NetworkError("first", `${ORIGIN}/v1/a`);
		const second = new TimeoutError(`${ORIGIN}/v1/b`, 10, first);
		first.cause = second;
		expect(first.toJSON().cause).toEqual({ name: "TimeoutError", message: "Request timeout after 10ms" });
		expect(second.toJSON().cause).toEqual({ name: "NetworkError", message: "first" });
		expect(() => JSON.stringify(first)).not.toThrow();
		expect(() => JSON.stringify(second)).not.toThrow();

		// A cycle downstream of the owner still terminates, one level past it.
		const head = new NetworkError("head", `${ORIGIN}/v1/head`);
		const loopA = new NetworkError("loop-a", `${ORIGIN}/v1/a`);
		const loopB = new NetworkError("loop-b", `${ORIGIN}/v1/b`, loopA);
		head.cause = loopA;
		loopA.cause = loopB;
		expect(head.toJSON().cause).toMatchObject({
			name: "NetworkError",
			message: "loop-a",
			cause: { name: "NetworkError", message: "loop-b" },
		});
		expect(() => JSON.stringify(head)).not.toThrow();
	});

	test("a cause whose own toJSON throws or cannot be written as JSON serializes as a leaf instead of throwing", () => {
		class Throwy extends Error {
			constructor() {
				super("throwy boom");
				this.name = "Throwy";
			}

			toJSON(): Record<string, unknown> {
				throw new RangeError("toJSON boom");
			}
		}

		const network = new NetworkError("net failed", `${ORIGIN}/v1/x`, new Throwy());
		expect(network.toJSON().cause).toEqual({ name: "Throwy", message: "throwy boom" });
		expect(network.toJSON()).toMatchObject({ name: "NetworkError", url: `${ORIGIN}/v1/x` });
		expect(() => JSON.stringify(network)).not.toThrow();

		class CyclicToJSON extends Error {
			constructor() {
				super("cyclic boom");
				this.name = "CyclicToJSON";
			}

			toJSON(): Record<string, unknown> {
				const serialized: Record<string, unknown> = { name: this.name, message: this.message };
				serialized.self = serialized;

				return serialized;
			}
		}

		const wrapped = new TimeoutError(`${ORIGIN}/v1/x`, 30, new CyclicToJSON());
		expect(wrapped.toJSON().cause).toEqual({ name: "CyclicToJSON", message: "cyclic boom" });
		expect(() => JSON.stringify(wrapped)).not.toThrow();
	});

	test("a cause whose nested foreign toJSON is stateful is materialized once, so serializing the returned cause cannot throw later", () => {
		let calls = 0;
		const nested = {
			toJSON(): Record<string, unknown> {
				calls += 1;
				if (calls > 1) throw new RangeError("second call");
				return { stage: "ok" };
			},
		};
		class StatefulCause extends Error {
			constructor() {
				super("stateful boom");
				this.name = "StatefulCause";
			}

			toJSON(): Record<string, unknown> {
				return { name: this.name, message: this.message, nested };
			}
		}

		const error = new NetworkError("net failed", `${ORIGIN}/v1/x`, new StatefulCause());
		const serialized = error.toJSON();
		expect(serialized.cause).toEqual({ name: "StatefulCause", message: "stateful boom", nested: { stage: "ok" } });
		expect(() => JSON.stringify(serialized)).not.toThrow();
		expect(calls).toBe(1);
		expect(() => JSON.stringify(error)).not.toThrow();
	});

	test("a throwing cause getter does not break toJSON of the client errors", () => {
		const errors: Array<ReelVaultError | NetworkError | TimeoutError> = [
			new ReelVaultError(500, "Down", { code: "server.down" }, `${ORIGIN}/v1/x`),
			new NetworkError("net failed", `${ORIGIN}/v1/x`),
			new TimeoutError(`${ORIGIN}/v1/x`, 30),
		];

		for (const error of errors) {
			Object.defineProperty(error, "cause", {
				configurable: true,
				get() {
					throw new Error("cause getter boom");
				},
			});

			expect(() => error.toJSON()).not.toThrow();
			expect(error.toJSON()).not.toHaveProperty("cause");
			expect(() => JSON.stringify(error)).not.toThrow();
		}
	});

	test("ReelVaultError.toJSON documents the caller's data identity and stays JSON-safe", () => {
		const data = { code: "server.down", detail: "Down", nested: { items: [1, true, "x"] } };
		const error = new ReelVaultError(503, "Down", data, `${ORIGIN}/v1/y`);

		const serialized = error.toJSON();
		expect(serialized.data).toBe(data);
		expect(error.data).toBe(data);
		expect(() => JSON.stringify(serialized)).not.toThrow();
		expect(() => JSON.stringify(error)).not.toThrow();
		const logged = JSON.stringify(serialized);
		expect(JSON.parse(logged).data).toEqual(data);
	});

	test("ReelVaultError serializes cyclic and BigInt data safely while the instance keeps the originals", () => {
		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;
		const nestedBigInt = { n: 10n };

		const cyclicError = new ReelVaultError(500, "Down", cyclic, `${ORIGIN}/v1/y`);
		expect(() => JSON.stringify(cyclicError)).not.toThrow();
		expect(cyclicError.toJSON().data).toBe("object");
		expect(cyclicError.data).toBe(cyclic);

		const bigIntError = new ReelVaultError(500, "Down", nestedBigInt, `${ORIGIN}/v1/y`);
		expect(() => JSON.stringify(bigIntError)).not.toThrow();
		expect(bigIntError.toJSON().data).toBe("object");
		expect(bigIntError.data).toBe(nestedBigInt);

		const directBigInt = new ReelVaultError(500, "Down", 10n, `${ORIGIN}/v1/y`);
		expect(JSON.stringify(directBigInt)).toContain('"data":"10"');

		const safeBody = { code: "server.down", detail: "Down" };
		expect(new ReelVaultError(500, "Down", safeBody, `${ORIGIN}/v1/y`).toJSON().data).toBe(safeBody);

		const nested = new NetworkError("net failed", `${ORIGIN}/v1/y`, cyclicError);
		expect(() => JSON.stringify(nested)).not.toThrow();
		expect(nested.toJSON().cause).toMatchObject({ name: "ReelVaultError", data: "object" });
	});

	test("ReelVaultValidationError serializes cyclic and BigInt values safely while the instance keeps the originals", () => {
		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;
		const nestedBigInt = { n: 10n };
		const error = new ReelVaultValidationError([
			{ path: "q", message: "bad query", value: cyclic },
			{ path: "n", message: "bad count", value: nestedBigInt },
			{ path: "b", message: "bad size", value: 10n },
			{ path: "d", message: "bad date", value: new Date("2026-01-01T00:00:00.000Z") },
			{ path: "i", message: "bad moment", value: new Date(Number.NaN) },
			{ path: "a", message: "bad list", value: [1, 2] },
			{ path: "s", message: "bad text", value: "plain" },
		]);

		expect(() => JSON.stringify(error)).not.toThrow();
		expect(error.toJSON().errors).toEqual([
			{ path: "q", message: "bad query", value: "object" },
			{ path: "n", message: "bad count", value: "object" },
			{ path: "b", message: "bad size", value: "10" },
			{ path: "d", message: "bad date", value: "2026-01-01T00:00:00.000Z" },
			{ path: "i", message: "bad moment", value: "Invalid Date" },
			{ path: "a", message: "bad list", value: "array" },
			{ path: "s", message: "bad text", value: "plain" },
		]);
		expect(error.toJSON()).toMatchObject({ name: "ReelVaultValidationError", url: undefined });
		expect(error.errors[0]?.value).toBe(cyclic);
		expect(error.errors[1]?.value).toBe(nestedBigInt);
	});

	test("ReelVaultValidationError accepts malformed entries and throwing accessors without throwing", () => {
		const throwingPath = {
			get path(): string {
				throw new Error("path getter boom");
			},
			message: "bad message",
			value: 1,
		};
		const throwingMessage = {
			path: "field",
			get message(): string {
				throw new Error("message getter boom");
			},
			value: 2,
		};
		const throwingValue = {
			path: "value",
			message: "bad value",
			get value(): unknown {
				throw new Error("value getter boom");
			},
		};

		let error: ReelVaultValidationError | undefined;
		expect(() => {
			error = new ReelVaultValidationError([null as never, throwingPath, throwingMessage, throwingValue]);
		}).not.toThrow();
		expect(error).toBeInstanceOf(ReelVaultValidationError);
		if (!(error instanceof ReelVaultValidationError)) return;

		expect(error.errors).toEqual([
			{ path: "", message: "Invalid validation error entry", value: null },
			{ path: "", message: "bad message", value: 1 },
			{ path: "field", message: "Invalid validation error entry", value: 2 },
			{ path: "value", message: "bad value", value: undefined },
		]);
		expect(() => JSON.stringify(error)).not.toThrow();
		const logged = JSON.stringify(error);
		expect(JSON.parse(logged).errors).toEqual([
			{ path: "", message: "Invalid validation error entry", value: null },
			{ path: "", message: "bad message", value: 1 },
			{ path: "field", message: "Invalid validation error entry", value: 2 },
			{ path: "value", message: "bad value" },
		]);
	});

	test("ReelVaultValidationError keeps its own entries and toJSON survives later mutations of the array", () => {
		const source = [{ path: "q", message: "bad query", value: 1 }];
		const error = new ReelVaultValidationError(source);
		source[0]!.path = "changed";
		source[0]!.message = "changed";
		expect(error.toJSON().errors).toEqual([{ path: "q", message: "bad query", value: 1 }]);

		error.errors.push(null as never);
		error.errors[0] = {
			get path(): string {
				throw new Error("mutated path boom");
			},
			message: "mutated",
			value: 2,
		};
		expect(() => JSON.stringify(error)).not.toThrow();
		expect(error.toJSON().errors).toEqual([
			{ path: "", message: "mutated", value: 2 },
			{ path: "", message: "Invalid validation error entry", value: null },
		]);
	});

	test("ReelVaultValidationError tolerates a throwing options accessor, a throwing errors length and a non-array replacement", () => {
		const options = {
			get method(): string {
				throw new Error("method getter boom");
			},
			get url(): string {
				throw new Error("url getter boom");
			},
		};
		let withOptions: ReelVaultValidationError | undefined;
		expect(() => {
			withOptions = new ReelVaultValidationError([{ path: "q", message: "bad", value: 1 }], options);
		}).not.toThrow();
		expect(withOptions).toBeInstanceOf(ReelVaultValidationError);
		expect(withOptions?.method).toBeUndefined();
		expect(withOptions?.url).toBeUndefined();

		const throwingLength = new Proxy([{ path: "q", message: "bad", value: 1 }], {
			get(target, property, receiver) {
				if (property === "length") throw new Error("length boom");

				return Reflect.get(target, property, receiver);
			},
		});
		let withProxy: ReelVaultValidationError | undefined;
		expect(() => {
			withProxy = new ReelVaultValidationError(throwingLength);
		}).not.toThrow();
		expect(withProxy?.errors).toEqual([]);

		for (const replacement of [null, "oops", {}]) {
			const mutated = new ReelVaultValidationError([{ path: "q", message: "bad", value: 1 }]);
			(mutated as unknown as { errors: unknown }).errors = replacement;
			expect(() => JSON.stringify(mutated)).not.toThrow();
			expect(mutated.toJSON().errors).toEqual([]);
		}
	});

	test("ReelVaultValidationError degrades a Date subclass whose getTime or toISOString throws", () => {
		class ThrowingTimeDate extends Date {
			override getTime(): number {
				throw new Error("getTime boom");
			}
		}

		class ThrowingIsoDate extends Date {
			override toISOString(): string {
				throw new Error("toISOString boom");
			}
		}

		const error = new ReelVaultValidationError([
			{ path: "a", message: "bad time", value: new ThrowingTimeDate("2026-01-01T00:00:00.000Z") },
			{ path: "b", message: "bad iso", value: new ThrowingIsoDate("2026-01-01T00:00:00.000Z") },
		]);

		expect(() => JSON.stringify(error)).not.toThrow();
		expect(error.toJSON().errors).toEqual([
			{ path: "a", message: "bad time", value: "object" },
			{ path: "b", message: "bad iso", value: "object" },
		]);
	});

	test("ReelVaultError construction tolerates a throwing errors length and throwing options accessors in every constructor", () => {
		const throwingLength = new Proxy([{ detail: "bad field" }], {
			get(target, property, receiver) {
				if (property === "length") throw new Error("length boom");

				return Reflect.get(target, property, receiver);
			},
		});
		let withProxy: ReelVaultError | undefined;
		expect(() => {
			withProxy = new ReelVaultError(400, "Bad Request", { errors: throwingLength }, `${ORIGIN}/v1/x`);
		}).not.toThrow();
		expect(withProxy?.message).toBe("HTTP 400: Bad Request");
		expect(withProxy?.errors).toBeUndefined();

		const throwingOptions = {
			get method(): string {
				throw new Error("method getter boom");
			},
			get url(): string {
				throw new Error("url getter boom");
			},
			get attempt(): number {
				throw new Error("attempt getter boom");
			},
		};
		const constructed = [
			() => new ReelVaultError(500, "Down", { code: "server.down" }, `${ORIGIN}/v1/x`, undefined, throwingOptions),
			() => new TimeoutError(`${ORIGIN}/v1/x`, 30, undefined, throwingOptions),
			() => new NotModifiedError(undefined, `${ORIGIN}/v1/x`, throwingOptions),
			() => new ReelVaultValidationError([{ path: "q", message: "bad", value: 1 }], throwingOptions),
			() => new ReelVaultError(500, "Down", { code: "server.down" }, `${ORIGIN}/v1/x`, undefined, null as never),
			() => new TimeoutError(`${ORIGIN}/v1/x`, 30, undefined, null as never),
			() => new NotModifiedError(undefined, `${ORIGIN}/v1/x`, null as never),
			() => new ReelVaultValidationError([{ path: "q", message: "bad", value: 1 }], null as never),
		];
		for (const construct of constructed) {
			let error: { method?: string | undefined; attempt?: number | undefined } | undefined;
			expect(() => {
				error = construct();
			}).not.toThrow();
			expect(error?.method).toBeUndefined();
			expect(error?.attempt).toBeUndefined();
		}
	});

	test("ReelVaultError keeps a params key named __proto__ as an ordinary entry", () => {
		const data = JSON.parse('{"code":"not_found","params":{"__proto__":"polluted","id":"7"}}') as unknown;
		const error = new ReelVaultError(404, "Not Found", data, `${ORIGIN}/v1/x`);
		const params = error.params as Record<string, string>;

		expect(Object.hasOwn(params, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(params, "__proto__")?.value).toBe("polluted");
		expect(params.id).toBe("7");
		expect(JSON.stringify(params)).toBe('{"__proto__":"polluted","id":"7"}');
		expect(Object.getPrototypeOf(params)).toBe(Object.prototype);
	});

	test("ReelVaultError reads throwing data accessors defensively", () => {
		const data = {
			get code(): string {
				throw new Error("code getter boom");
			},
			get detail(): string {
				throw new Error("detail getter boom");
			},
			get title(): string {
				throw new Error("title getter boom");
			},
			get params(): Record<string, string> {
				throw new Error("params getter boom");
			},
			get errors(): unknown[] {
				throw new Error("errors getter boom");
			},
		};

		let error: ReelVaultError | undefined;
		expect(() => {
			error = new ReelVaultError(400, "Bad Request", data, `${ORIGIN}/v1/x`);
		}).not.toThrow();
		expect(error).toBeInstanceOf(ReelVaultError);
		if (!(error instanceof ReelVaultError)) return;

		expect(error.message).toBe("HTTP 400: Bad Request");
		expect(error.code).toBeUndefined();
		expect(error.params).toBeUndefined();
		expect(error.errors).toBeUndefined();
		expect(() => JSON.stringify(error)).not.toThrow();
	});

	test("ReelVaultError skips only the throwing members of params and errors", () => {
		const params: Record<string, string> = { ok: "yes" };
		Object.defineProperty(params, "bad", {
			enumerable: true,
			get() {
				throw new Error("param getter boom");
			},
		});
		const badField = {
			pointer: "/title",
			get detail(): string {
				throw new Error("error field getter boom");
			},
		};
		const data = { code: "auth.session_invalid", params, errors: [badField, { parameter: "page", code: "not_a_real_code" }] };

		const error = new ReelVaultError(400, "Bad Request", data, `${ORIGIN}/v1/x`);

		expect(error.code).toBe("auth.session_invalid");
		expect(error.params).toEqual({ ok: "yes" });
		expect(error.errors).toEqual([{ pointer: "/title" }, { parameter: "page" }]);
		expect(() => JSON.stringify(error)).not.toThrow();
	});
});

describe("maxTokenRefreshAttempts normalization", () => {
	test("NaN and Infinity fall back to one refresh, like the default", async () => {
		for (const attempts of [Number.NaN, Number.POSITIVE_INFINITY]) {
			let refreshes = 0;
			const { client, sent } = scriptedClient([unauthorized, unauthorized, ok], {
				accessToken: "old",
				maxTokenRefreshAttempts: attempts,
				onTokenExpired: () => {
					refreshes += 1;

					return "new";
				},
			});

			await expect(client.catalog.getFilterOptions()).rejects.toMatchObject({ status: 401 });
			expect(refreshes).toBe(1);
			expect(sent).toHaveLength(2);
		}
	});

	test("a negative maxTokenRefreshAttempts reads as zero refreshes", async () => {
		let refreshes = 0;
		const { client, sent } = scriptedClient([unauthorized, ok], {
			accessToken: "old",
			maxTokenRefreshAttempts: -1,
			onTokenExpired: () => {
				refreshes += 1;

				return "new";
			},
		});

		await expect(client.catalog.getFilterOptions()).rejects.toMatchObject({ status: 401 });
		expect(refreshes).toBe(0);
		expect(sent).toHaveLength(1);
	});
});

/**
 * A fetcher that answers 503 until its own fuse blows (then a non-retryable 400),
 * so a regression to unbounded retries fails on the send count instead of
 * looping forever.
 */
function fusedUnavailableClient() {
	let sends = 0;
	const fetcher: Fetcher = () => {
		sends += 1;

		return Promise.resolve(sends > 8 ? new Response("bad request", { status: 400 }) : unavailable());
	};

	return { fetcher, sends: () => sends };
}

describe("numeric config normalization", () => {
	test("maxRetries Infinity falls back to 3 through ReelVaultClient: exactly 1 + 3 sends", async () => {
		const fused = fusedUnavailableClient();
		const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher: fused.fetcher, maxRetries: Number.POSITIVE_INFINITY });

		await expect(client.catalog.getFilterOptions()).rejects.toMatchObject({ status: 503 });
		expect(fused.sends()).toBe(4);
	});

	test("maxRetries Infinity falls back to 3 through a direct HttpClient: exactly 1 + 3 sends", async () => {
		const fused = fusedUnavailableClient();
		const http = new HttpClient({ ...transportConfig(), maxRetries: Number.POSITIVE_INFINITY, fetcher: fused.fetcher });

		await expect(http.request({ path: "/metadata/filter-options" })).rejects.toMatchObject({ status: 503 });
		expect(fused.sends()).toBe(4);
	});

	test("maxRetries NaN falls back to the default 3, a negative reads as zero retries", async () => {
		for (const [maxRetries, expectedSends] of [
			[Number.NaN, 4],
			[-2, 1],
		] as const) {
			const fused = fusedUnavailableClient();
			const client = new ReelVaultClient({ baseUrl: ORIGIN, fetcher: fused.fetcher, maxRetries });

			await expect(client.catalog.getFilterOptions()).rejects.toMatchObject({ status: 503 });
			expect(fused.sends()).toBe(expectedSends);
		}
	});

	test("NaN maxTokenRefreshAttempts through a direct HttpClient falls back to one refresh", async () => {
		let refreshes = 0;
		let sends = 0;
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old",
			maxTokenRefreshAttempts: Number.NaN,
			onTokenExpired: () => {
				refreshes += 1;

				return "new";
			},
			fetcher: () => {
				sends += 1;

				return Promise.resolve(unauthorized());
			},
		});

		await expect(http.request({ path: "/me" })).rejects.toMatchObject({ status: 401 });
		expect(refreshes).toBe(1);
		expect(sends).toBe(2);
	});

	test("timeout NaN and Infinity fall back to the default instead of expiring at once", async () => {
		for (const timeout of [Number.NaN, Number.POSITIVE_INFINITY]) {
			const http = new HttpClient({
				...transportConfig(),
				timeout,
				fetcher: () =>
					new Promise<Response>((resolve) => {
						setTimeout(() => resolve(ok()), 25);
					}),
			});

			await expect(http.request({ path: "/metadata/filter-options" })).resolves.toMatchObject({ statuses: [{ value: "Ended" }] });
		}
	});

	test("the default timeout is 60 s, so the documented ~60 s playlist wait is not cut at 30 s", async () => {
		jest.useFakeTimers();
		try {
			let outcome: string | undefined;
			const client = new ReelVaultClient({
				baseUrl: ORIGIN,
				maxRetries: 0,
				fetcher: (_url, options) =>
					new Promise<Response>((_resolve, reject) => {
						options.signal?.addEventListener("abort", () => reject(options.signal?.reason), { once: true });
					}),
			});
			const request = client.catalog.getFilterOptions().then(
				() => {
					outcome = "resolved";
				},
				(error: unknown) => {
					outcome = error instanceof TimeoutError ? `timeout ${error.timeout}` : "other";
				},
			);

			await jest.advanceTimersByTimeAsync(30_000);
			expect(outcome).toBeUndefined();
			await jest.advanceTimersByTimeAsync(30_000);
			await request;
			expect(outcome).toBe("timeout 60000");
		} finally {
			jest.useRealTimers();
		}
	});

	test("a per-request timeoutMs bounds one resource call through the fake fetcher", async () => {
		const client = new ReelVaultClient({
			baseUrl: ORIGIN,
			fetcher: () =>
				new Promise<Response>((resolve) => {
					setTimeout(() => resolve(ok()), 60);
				}),
		});

		await expect(client.catalog.getFilterOptions(undefined, { timeoutMs: 5 })).rejects.toBeInstanceOf(TimeoutError);
		await expect(client.catalog.getFilterOptions(undefined, { timeoutMs: 5_000 })).resolves.toMatchObject({
			statuses: [{ value: "Ended" }],
		});
	});
});

describe("authorization header", () => {
	/** The raw header entries of every sent request, as a plain record sees them. */
	function recordingTransport(config: Partial<ResourceConfig>) {
		const sent: Array<Array<[string, string]>> = [];
		const http = new HttpClient({
			...transportConfig(),
			...config,
			fetcher: (_url, options) => {
				const headers = options.headers;
				const entries =
					headers instanceof Headers || Array.isArray(headers) ? [...new Headers(headers).entries()] : Object.entries(headers ?? {});
				sent.push(entries.toSorted((a, b) => a[0].localeCompare(b[0])));

				return Promise.resolve(ok());
			},
		});

		return { http, sent };
	}

	test("a per-request authorization header wins over the configured token, in any letter case", async () => {
		const { http, sent } = recordingTransport({ accessToken: "config-token" });

		await http.request({ path: "/me", headers: { authorization: "Bearer per-request" } });

		expect(sent).toEqual([
			[
				["authorization", "Bearer per-request"],
				["x-request-id", expect.any(String)],
			],
		]);
	});

	test("header spellings that differ only in case merge into one, with the per-request value winning", async () => {
		const { http, sent } = recordingTransport({
			accessToken: "config-token",
			defaultHeaders: { "X-Trace": "default", Authorization: "Bearer default" },
		});

		await http.request({
			path: "/me",
			headers: [
				["x-trace", "per-request"],
				["AUTHORIZATION", "Bearer per-request"],
			],
		});

		expect(sent).toEqual([
			[
				["authorization", "Bearer per-request"],
				["x-request-id", expect.any(String)],
				["x-trace", "per-request"],
			],
		]);
	});

	test("the configured token is sent when the request sets no authorization header", async () => {
		const { http, sent } = recordingTransport({ accessToken: "config-token" });

		await http.request({ path: "/me" });

		expect(sent).toEqual([
			[
				["authorization", "Bearer config-token"],
				["x-request-id", expect.any(String)],
			],
		]);
	});

	test("a 401 for a request with its own authorization header is not refreshed", async () => {
		let calls = 0;
		let refreshes = 0;
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "config-token",
			onTokenExpired: () => {
				refreshes += 1;

				return "fresh-token";
			},
			fetcher: () => {
				calls += 1;

				return Promise.resolve(unauthorized());
			},
		});

		const failure = await http.request({ path: "/me", headers: { Authorization: "Bearer per-request" } }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(calls).toBe(1);
		expect(refreshes).toBe(0);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
	});

	test("a 401 is not refreshed when the authorization comes from the default headers", async () => {
		let calls = 0;
		let refreshes = 0;
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "config-token",
			defaultHeaders: { Authorization: "Bearer default" },
			onTokenExpired: () => {
				refreshes += 1;

				return "fresh-token";
			},
			fetcher: () => {
				calls += 1;

				return Promise.resolve(unauthorized());
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(calls).toBe(1);
		expect(refreshes).toBe(0);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
	});

	test("a 401 is not refreshed when a request interceptor supplies the authorization", async () => {
		let calls = 0;
		let refreshes = 0;
		const sentAuthorization: Array<string | null> = [];
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "config-token",
			onTokenExpired: () => {
				refreshes += 1;

				return "fresh-token";
			},
			requestInterceptors: [
				(url, options) => {
					const headers = new Headers(options.headers);
					headers.set("authorization", "Bearer interceptor-token");

					return Promise.resolve({ url, options: { ...options, headers } });
				},
			],
			fetcher: (_url, options) => {
				calls += 1;
				sentAuthorization.push(new Headers(options.headers).get("authorization"));

				return Promise.resolve(unauthorized());
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(calls).toBe(1);
		expect(refreshes).toBe(0);
		expect(sentAuthorization).toEqual(["Bearer interceptor-token"]);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
	});

	test("a 401 is still refreshed when an interceptor sets no authorization of its own", async () => {
		const sentAuthorization: Array<string | null> = [];
		let refreshes = 0;
		const http = new HttpClient({
			...transportConfig(),
			accessToken: "old-token",
			onTokenExpired: () => {
				refreshes += 1;

				return "fresh-token";
			},
			requestInterceptors: [
				(url, options) => {
					const headers = new Headers(options.headers);
					headers.set("x-trace", "trace-1");

					return Promise.resolve({ url, options: { ...options, headers } });
				},
			],
			fetcher: (_url, options) => {
				sentAuthorization.push(new Headers(options.headers).get("authorization"));

				return Promise.resolve(sentAuthorization.length === 1 ? unauthorized() : ok());
			},
		});

		const result = await http.request<{ statuses: Array<{ value: string }> }>({ path: "/metadata/filter-options" });

		expect(result).toEqual({ statuses: [{ value: "Ended" }] });
		expect(refreshes).toBe(1);
		expect(sentAuthorization).toEqual(["Bearer old-token", "Bearer fresh-token"]);
	});
});

describe("not modified", () => {
	test("a conditional GET answered 304 rejects with NotModifiedError carrying the ETag, without a retry", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: () => {
				calls += 1;

				return Promise.resolve(new Response(null, { status: 304, headers: { etag: '"v1-etag"' } }));
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(calls).toBe(1);
		expect(failure).toBeInstanceOf(NotModifiedError);
		if (!(failure instanceof NotModifiedError)) return;
		expect(failure.name).toBe("NotModifiedError");
		expect(failure.code).toBe("not_modified");
		expect(failure.status).toBe(304);
		expect(failure.etag).toBe('"v1-etag"');
		expect(failure.params).toEqual({ etag: '"v1-etag"' });
		expect(failure.url).toBe(`${ORIGIN}/v1/me`);
	});

	test("a 200 still resolves normally", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: () => {
				calls += 1;

				return Promise.resolve(ok());
			},
		});

		const result = await http.request<{ statuses: Array<{ value: string }> }>({ path: "/metadata/filter-options" });

		expect(calls).toBe(1);
		expect(result).toEqual({ statuses: [{ value: "Ended" }] });
	});
});

describe("responses and URLs", () => {
	test("a success with a malformed JSON body reports its status and URL", async () => {
		const { client } = scriptedClient([() => new Response("{not json", { status: 200, headers: { "content-type": "application/json" } })]);

		const error = await client.catalog.getFilterOptions().then(
			() => null,
			(failure: unknown) => failure,
		);

		expect(error).toBeInstanceOf(ReelVaultError);
		expect(error instanceof ReelVaultError ? [error.status, error.url] : null).toEqual([200, `${ORIGIN}/v1/metadata/filter-options`]);
		expect(error instanceof ReelVaultError ? error.cause : null).toBeInstanceOf(SyntaxError);
	});

	test("a missing path id is refused before any request is sent", async () => {
		const { client, sent } = scriptedClient([ok]);

		const error = await client.libraries.scan("").then(
			() => null,
			(failure: unknown) => failure,
		);

		expect(error).toBeInstanceOf(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("a missing path id refusal names the method and the URL it meant to send, and sends nothing", async () => {
		const { client, sent } = scriptedClient([ok]);

		const failure = await client.metadata.get("").then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		expect(failure).toMatchObject({ method: "GET", url: `${ORIGIN}/v1/metadata/` });
		expect(sent).toEqual([]);
	});

	test("a query refusal names the method and the URL without the query it could not serialize", async () => {
		const sent: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (url) => {
				sent.push(url);

				return Promise.resolve(ok());
			},
		});

		const failure = await http
			.request({ method: "PUT", path: "/jobs", query: { from: new Date(Number.NaN) }, body: JSON.stringify({ title: "t1" }) })
			.then(
				() => null,
				(error: unknown) => error,
			);
		const objectFailure = await http.request({ method: "PUT", path: "/jobs", query: { filter: { level: "error" } } }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		expect(failure).toMatchObject({ method: "PUT", url: `${ORIGIN}/v1/jobs` });
		expect(objectFailure).toBeInstanceOf(ReelVaultValidationError);
		expect(objectFailure).toMatchObject({ method: "PUT", url: `${ORIGIN}/v1/jobs` });
		expect(sent).toEqual([]);
	});

	test("a server behind a path prefix keeps the prefix in every request and link", async () => {
		const { client, sent } = scriptedClient([ok], { baseUrl: "https://media.example.org/reelvault/" });

		await client.catalog.getFilterOptions();

		expect(sent[0]?.url).toBe("https://media.example.org/reelvault/v1/metadata/filter-options");
		expect(client.events.getWebSocketUrl()).toBe("wss://media.example.org/reelvault/v1/events/ws?compact=1");
	});

	test("array filters repeat their key and empty ones are left out", async () => {
		const sent: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (url) => {
				sent.push(url);

				return Promise.resolve(ok());
			},
		});

		await http.request({ path: "/admin/logs", query: { level: ["error", "warn"], q: undefined, module: null } });

		expect(sent).toEqual([`${ORIGIN}/v1/admin/logs?level=error&level=warn`]);
	});

	test("a date query value serializes as an ISO string", async () => {
		const sent: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (url) => {
				sent.push(url);

				return Promise.resolve(ok());
			},
		});

		await http.request({ path: "/admin/logs", query: { from: new Date("2026-01-02T03:04:05.000Z"), days: [1, 2] } });

		expect(sent).toEqual([`${ORIGIN}/v1/admin/logs?from=2026-01-02T03%3A04%3A05.000Z&days=1&days=2`]);
	});

	test("a nested object query value is refused before any request is sent", async () => {
		const sent: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (url) => {
				sent.push(url);

				return Promise.resolve(ok());
			},
		});

		const failure = await http.request({ path: "/admin/logs", query: { filter: { level: "error" } } }).then(
			() => null,
			(error: unknown) => error,
		);
		const arrayFailure = await http.request({ path: "/admin/logs", query: { level: [{ value: "error" }] } }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		expect(arrayFailure).toBeInstanceOf(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("an invalid date query value is refused as a validation error before any request is sent", async () => {
		const sent: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (url) => {
				sent.push(url);

				return Promise.resolve(ok());
			},
		});

		const failure = await http.request({ path: "/admin/logs", query: { from: new Date(Number.NaN) } }).then(
			() => null,
			(error: unknown) => error,
		);
		const arrayFailure = await http.request({ path: "/admin/logs", query: { from: [new Date(Number.NaN)] } }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultValidationError);
		expect(arrayFailure).toBeInstanceOf(ReelVaultValidationError);
		expect(sent).toEqual([]);
	});

	test("a non-finite number query value is a validation error and no request is sent", async () => {
		const sent: string[] = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (url) => {
				sent.push(url);

				return Promise.resolve(ok());
			},
		});

		for (const limit of [Number.NaN, Number.POSITIVE_INFINITY]) {
			const failure = await http.request({ path: "/admin/logs", query: { limit } }).then(
				() => null,
				(error: unknown) => error,
			);

			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			if (failure instanceof ReelVaultValidationError) expect(failure.errors).toMatchObject([{ path: "limit" }]);
		}
		expect(sent).toEqual([]);
	});

	test("several trailing slashes on the base url collapse into one", async () => {
		const { client, sent } = scriptedClient([ok], { baseUrl: "https://media.example.org/reelvault///" });

		await client.catalog.getFilterOptions();

		expect(sent[0]?.url).toBe("https://media.example.org/reelvault/v1/metadata/filter-options");
		expect(client.events.getWebSocketUrl()).toBe("wss://media.example.org/reelvault/v1/events/ws?compact=1");
	});
});

describe("body deadline", () => {
	/** A fetcher whose body stream never produces a byte, like a stalled server sends. */
	function hangingBodyClient(timeout: number): HttpClient {
		return new HttpClient({
			...transportConfig(),
			timeout,
			maxRetries: 0,
			fetcher: (_url, options) =>
				Promise.resolve(
					new Response(
						new ReadableStream<Uint8Array>({
							start(controller) {
								options.signal?.addEventListener("abort", () => controller.error(options.signal?.reason ?? new Error("aborted")), {
									once: true,
								});
							},
							pull() {
								// Never enqueues: the body stalls after the headers.
							},
						}),
						{ headers: { "content-type": "application/json" } },
					),
				),
		});
	}

	test("a body that never arrives fails at the timeout instead of hanging the request", async () => {
		const http = hangingBodyClient(50);

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(TimeoutError);
		expect(failure).toMatchObject({ method: "GET", attempt: 0 });
	});

	test("aborting while the body streams rejects with the caller's reason", async () => {
		const http = hangingBodyClient(30_000);
		const controller = new AbortController();
		const reason = new Error("caller gave up");

		const pending = http.request({ path: "/me", signal: controller.signal }).then(
			() => null,
			(error: unknown) => error,
		);
		setTimeout(() => controller.abort(reason), 25);

		expect(await pending).toBe(reason);
	});
});

describe("deduplication", () => {
	test("concurrent identical GETs share one network request", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: async () => {
				calls += 1;
				await Promise.resolve();

				return Response.json({ calls });
			},
		});

		const [first, second] = await Promise.all([http.request({ path: "/me" }), http.request({ path: "/me" })]);

		expect(calls).toBe(1);
		expect(first).toEqual({ calls: 1 });
		expect(second).toEqual({ calls: 1 });
	});

	test("concurrent identical GETs give each caller its own copy of the result", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: async () => {
				calls += 1;
				await Promise.resolve();

				return Response.json({ calls, nested: { id: "a" }, items: ["a"] });
			},
		});

		const [first, second] = await Promise.all([
			http.request<{ calls: number; nested: { id: string }; items: string[] }>({ path: "/me" }),
			http.request<{ calls: number; nested: { id: string }; items: string[] }>({ path: "/me" }),
		]);

		expect(calls).toBe(1);
		expect(first).not.toBe(second);
		first.nested.id = "mutated-by-first";
		first.items.push("extra");
		expect(second).toEqual({ calls: 1, nested: { id: "a" }, items: ["a"] });
		second.nested.id = "mutated-by-second";
		expect(first.nested).toEqual({ id: "mutated-by-first" });
	});

	test("concurrent identical GETs with different timeoutMs run separately, each under its own budget", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: async () => {
				calls += 1;
				const at = calls;
				await Promise.resolve();

				return Response.json({ calls: at });
			},
		});

		const [first, second] = await Promise.all([
			http.request<{ calls: number }>({ path: "/me", timeout: 5_000 }),
			http.request<{ calls: number }>({ path: "/me", timeout: 6_000 }),
		]);

		expect(calls).toBe(2);
		expect(first).toEqual({ calls: 1 });
		expect(second).toEqual({ calls: 2 });
	});

	test("concurrent identical GETs with the same timeoutMs still share one network request", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: async () => {
				calls += 1;
				await Promise.resolve();

				return Response.json({ calls });
			},
		});

		await Promise.all([http.request({ path: "/me", timeout: 5_000 }), http.request({ path: "/me", timeout: 5_000 })]);

		expect(calls).toBe(1);
	});

	test("a GET that opted out of retries never joins a retrying leader", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 1,
			fetcher: () => {
				calls += 1;

				return Promise.resolve(unavailable());
			},
		});

		const [leader, joiner] = await Promise.allSettled([http.request({ path: "/me" }), http.request({ path: "/me", skipRetry: true })]);

		// The leader is sent twice (one retry); the skipRetry call is sent once.
		expect(calls).toBe(3);
		expect(leader.status).toBe("rejected");
		expect(joiner.status).toBe("rejected");
	});

	test("a settled request is untracked, so the next identical GET is sent again", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: async () => {
				calls += 1;
				await Promise.resolve();

				return Response.json({ calls });
			},
		});

		const first = await http.request({ path: "/me" });
		const second = await http.request({ path: "/me" });

		expect(calls).toBe(2);
		expect(first).toEqual({ calls: 1 });
		expect(second).toEqual({ calls: 2 });
	});
});

describe("request ids", () => {
	test("every request carries a server-safe x-request-id", async () => {
		const { client, sent } = scriptedClient([ok]);

		await client.catalog.getFilterOptions();

		expect(sent).toHaveLength(1);
		expect(sent[0]?.requestId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
	});

	test("two requests carry different ids", async () => {
		const { client, sent } = scriptedClient([ok]);

		await client.catalog.getFilterOptions();
		await client.catalog.getFilterOptions();

		expect(sent).toHaveLength(2);
		expect(sent[0]?.requestId).not.toBe(sent[1]?.requestId);
	});

	test("a retried request resends the id it started with", async () => {
		const { client, sent } = scriptedClient([unavailable, ok]);

		await client.catalog.getFilterOptions();

		expect(sent).toHaveLength(2);
		expect(sent[0]?.requestId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
		expect(sent[1]?.requestId).toBe(sent[0]?.requestId);
	});

	test("a token-refresh resend keeps the id of the request it repeats", async () => {
		const { client, sent } = scriptedClient([unauthorized, ok], {
			accessToken: "old-token",
			onTokenExpired: () => "new-token",
		});

		await client.catalog.getFilterOptions();

		expect(sent).toHaveLength(2);
		expect(sent[0]?.requestId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
		expect(sent[1]?.requestId).toBe(sent[0]?.requestId);
	});

	test("a caller-supplied id is sent unchanged, per call or as a default", async () => {
		const sentIds: Array<string | null> = [];
		const http = new HttpClient({
			...transportConfig(),
			defaultHeaders: { "X-Request-Id": "default-id" },
			fetcher: (_url, options) => {
				sentIds.push(new Headers(options.headers).get("x-request-id"));

				return Promise.resolve(ok());
			},
		});

		await http.request({ path: "/me", headers: { "x-request-id": "call-id" } });
		await http.request({ path: "/me" });

		expect(sentIds).toEqual(["call-id", "default-id"]);
	});

	test("a valid caller-supplied id at the 64-character limit is sent unchanged", async () => {
		const atLimit = "a".repeat(64);
		const sentIds: Array<string | null> = [];
		const http = new HttpClient({
			...transportConfig(),
			fetcher: (_url, options) => {
				sentIds.push(new Headers(options.headers).get("x-request-id"));

				return Promise.resolve(ok());
			},
		});

		await http.request({ path: "/me", headers: { "x-request-id": atLimit } });

		expect(sentIds).toEqual([atLimit]);
	});

	test("an empty or malformed caller-supplied id is replaced with a fresh server-safe id", async () => {
		const sentIds: Array<string | null> = [];
		const http = new HttpClient({
			...transportConfig(),
			defaultHeaders: { "x-request-id": "" },
			fetcher: (_url, options) => {
				sentIds.push(new Headers(options.headers).get("x-request-id"));

				return Promise.resolve(ok());
			},
		});
		const invalidIds = ["", "x".repeat(65), "bad/id", "has space", "line\nbreak"];

		for (const id of invalidIds) await http.request({ path: "/me", headers: { "x-request-id": id } });
		await http.request({ path: "/me" });

		expect(sentIds).toHaveLength(invalidIds.length + 1);
		for (const id of sentIds) expect(id).toMatch(SERVER_ACCEPTED_REQUEST_ID);
		expect(new Set(sentIds).size).toBe(sentIds.length);
		for (const id of invalidIds) expect(sentIds).not.toContain(id);
	});

	test("duplicate default header spellings resolve to the id that is actually sent and reported", async () => {
		let sentId: string | undefined;
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			defaultHeaders: { "X-Request-Id": "first-id", "x-request-id": "last-id" },
			fetcher: (_url, options) => {
				sentId = new Headers(options.headers).get("x-request-id") ?? undefined;

				return Promise.resolve(new Response("down", { status: 503 }));
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentId).toBe("last-id");
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (failure instanceof ReelVaultError) expect(failure.requestId).toBe("last-id");
	});

	test("an invalid duplicate default spelling is replaced instead of sending the earlier valid one", async () => {
		const sentIds: Array<string | undefined> = [];
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			defaultHeaders: { "x-request-id": "first-id", "X-Request-Id": "x".repeat(65) },
			fetcher: (_url, options) => {
				sentIds.push(new Headers(options.headers).get("x-request-id") ?? undefined);

				return Promise.resolve(new Response("down", { status: 503 }));
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		const sentId = sentIds[0] ?? undefined;
		expect(sentIds).toHaveLength(1);
		expect(sentId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
		expect(sentId).not.toBe("first-id");
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (failure instanceof ReelVaultError) expect(failure.requestId).toBe(sentId);
	});

	test("an error without a server id falls back to the replacement id when the caller id was invalid", async () => {
		let sentId: string | undefined;
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			fetcher: (_url, options) => {
				sentId = new Headers(options.headers).get("x-request-id") ?? undefined;

				return Promise.resolve(new Response("down", { status: 503 }));
			},
		});

		const failure = await http.request({ path: "/me", headers: { "x-request-id": "" } }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (failure instanceof ReelVaultError) expect(failure.requestId).toBe(sentId);
	});

	test("an error reports the id the server echoed", async () => {
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			fetcher: () => Promise.resolve(new Response("down", { status: 503, headers: { "x-request-id": "server-id" } })),
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (failure instanceof ReelVaultError) expect(failure.requestId).toBe("server-id");
	});

	test("an error without a server id keeps the id that was sent", async () => {
		let sentId: string | undefined;
		const http = new HttpClient({
			...transportConfig(),
			maxRetries: 0,
			fetcher: (_url, options) => {
				sentId = new Headers(options.headers).get("x-request-id") ?? undefined;

				return Promise.resolve(new Response("down", { status: 503 }));
			},
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(sentId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
		expect(failure).toBeInstanceOf(ReelVaultError);
		if (failure instanceof ReelVaultError) expect(failure.requestId).toBe(sentId);
	});

	test("a server that ignores the header answers exactly as before", async () => {
		const http = new HttpClient({ ...transportConfig(), fetcher: () => Promise.resolve(Response.json({ ok: true })) });

		await expect(http.request({ path: "/me" })).resolves.toEqual({ ok: true });
	});

	test("deduplicated GETs still share one send", async () => {
		let calls = 0;
		const http = new HttpClient({
			...transportConfig(),
			fetcher: () => {
				calls += 1;

				return Promise.resolve(Response.json({ calls }));
			},
		});

		const [first, second] = await Promise.all([http.request({ path: "/me" }), http.request({ path: "/me" })]);

		expect(calls).toBe(1);
		expect(first).toEqual({ calls: 1 });
		expect(second).toEqual({ calls: 1 });
	});
});

describe("problem details", () => {
	const errorResponse =
		(body: unknown, contentType: string, status: number, headers: Record<string, string> = {}): Fetcher =>
		() =>
			Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": contentType, ...headers } }));

	test("a problem+json body keeps every RFC 9457 field in the error data", async () => {
		const body = {
			type: "https://reelvault.org/problems/validation-failed",
			title: "Validation failed",
			status: 422,
			detail: "One or more fields are invalid.",
			instance: "/v1/metadata",
			errors: [{ pointer: "/title", code: "too_long", detail: "Must be at most 200 characters" }],
			statusCode: 422,
			code: "validation.failed",
			params: { field: "title" },
			details: { hint: "shorten it" },
			requestId: "req-123",
		};
		const http = new HttpClient({
			...transportConfig(),
			fetcher: errorResponse(body, "application/problem+json; charset=utf-8", 422),
		});

		const failure = await http.request({ path: "/metadata", method: "POST", skipRetry: true }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(422);
		expect(failure.code).toBe("validation.failed");
		expect(failure.params).toEqual({ field: "title" });
		expect(failure.data).toEqual(body);
		expect(failure.toJSON().data).toEqual(body);
	});

	test("the error envelope errors are exposed typed, defensively parsed from data", async () => {
		const body = {
			statusCode: 422,
			code: "validation.failed",
			errors: [
				{ pointer: "/title", parameter: "title", code: "too_long", detail: "Must be at most 200 characters", unexpected: "stripped" },
				{ pointer: 42, code: "wrong_type", detail: "Not a string pointer" },
				"not a record",
				null,
				{ detail: "Only a detail" },
			],
		};
		const http = new HttpClient({
			...transportConfig(),
			fetcher: errorResponse(body, "application/json", 422),
		});

		const failure = await http.request({ path: "/metadata", method: "POST", skipRetry: true }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		const expected = [
			{ pointer: "/title", parameter: "title", code: "too_long", detail: "Must be at most 200 characters" },
			{ detail: "Only a detail" },
		] as const;
		expect(failure.errors).toEqual(expected);
		expect(failure.toJSON().errors).toEqual(expected);
		expect(failure.data).toEqual(body);

		const withoutErrors = new HttpClient({
			...transportConfig(),
			fetcher: errorResponse({ statusCode: 422, code: "validation.failed" }, "application/json", 422),
		});
		const absent = await withoutErrors.request({ path: "/metadata", method: "POST", skipRetry: true }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(absent).toBeInstanceOf(ReelVaultError);
		if (absent instanceof ReelVaultError) expect(absent.errors).toBeUndefined();
	});

	test("the full 1.7 envelope parses with its problem fields as the message", async () => {
		const body = {
			type: "https://reelvault.org/problems/session-invalid",
			title: "Session invalid",
			status: 401,
			detail: "The session has expired.",
			instance: "/v1/me",
			statusCode: 401,
			code: "auth.session_invalid",
			requestId: "req-1",
		};
		const http = new HttpClient({
			...transportConfig(),
			fetcher: errorResponse(body, "application/problem+json", 401, { "x-request-id": "req-1" }),
		});

		const failure = await http.request({ path: "/me" }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.status).toBe(401);
		expect(failure.code).toBe("auth.session_invalid");
		expect(failure.message).toContain("The session has expired.");
		expect(failure.data).toEqual(body);
	});

	test("legacy message and error fields are no longer read as code or message", async () => {
		const legacy = new HttpClient({
			...transportConfig(),
			fetcher: errorResponse({ statusCode: 400, error: "legacy.code", message: "Legacy text" }, "application/json", 400),
		});
		const legacyFailure = await legacy.request({ path: "/me", skipRetry: true }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(legacyFailure).toBeInstanceOf(ReelVaultError);
		if (!(legacyFailure instanceof ReelVaultError)) return;
		expect(legacyFailure.code).toBeUndefined();
		expect(legacyFailure.message).toContain("Request failed with status 400");
		expect(legacyFailure.message).not.toContain("Legacy text");
	});

	test("the first field error's detail is the message when the envelope has none", async () => {
		const http = new HttpClient({
			...transportConfig(),
			fetcher: errorResponse(
				{
					type: "https://reelvault.org/problems/validation-failed",
					status: 422,
					statusCode: 422,
					code: "validation.failed",
					errors: [{ pointer: "/title", detail: "Must be at most 200 characters", message: "Legacy member text" }],
				},
				"application/problem+json",
				422,
			),
		});

		const failure = await http.request({ path: "/metadata", method: "POST", skipRetry: true }).then(
			() => null,
			(error: unknown) => error,
		);

		expect(failure).toBeInstanceOf(ReelVaultError);
		if (!(failure instanceof ReelVaultError)) return;
		expect(failure.message).toContain("Must be at most 200 characters");
		expect(failure.message).not.toContain("Legacy member text");
	});
});
