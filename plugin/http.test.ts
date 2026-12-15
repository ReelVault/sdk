import { describe, expect, test } from "bun:test";
import { Type as t } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { ApiErrorResponseSchema } from "../common/api";
import type { PluginHttpMethod, PluginHttpRequest, PluginHttpStream } from "./http";
import { fail, ok, PLUGIN_HTTP_METHODS, route, sse } from "./http";
import { PLUGIN_CAPABILITIES } from "./vocabulary";

async function readStream(stream: PluginHttpStream | undefined): Promise<string> {
	if (!(stream instanceof ReadableStream)) throw new Error("The SSE response has no readable stream");

	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let text = "";
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		text += decoder.decode(value);
	}

	return text;
}

describe("plugin HTTP helpers", () => {
	test("PLUGIN_HTTP_METHODS pins the exact methods a plugin route may declare", () => {
		const methods: readonly PluginHttpMethod[] = PLUGIN_HTTP_METHODS;

		expect(methods).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
		expect(methods).not.toContain("FETCH");
	});

	test("every declared method is accepted by route()", () => {
		for (const method of PLUGIN_HTTP_METHODS) {
			const definition = route({ method, path: "/items", access: "user", handler: () => ok(null) });

			expect(definition.method).toBe(method);
		}
	});

	test("sse emits one data frame per event with the event-stream content type", async () => {
		const response = sse(
			(async function* () {
				for (const event of [
					{ token: "a", done: false },
					{ token: "b", done: true },
				]) {
					yield await Promise.resolve(event);
				}
			})(),
			{ headers: { "x-source": "plugin" } },
		);

		expect(response.status).toBe(200);
		expect(response.headers).toEqual({ "x-source": "plugin", "content-type": "text/event-stream" });
		expect(await readStream(response.stream)).toBe('data: {"token":"a","done":false}\n\ndata: {"token":"b","done":true}\n\n');
	});

	test("sse overrides a caller content type written in another case instead of merging with it", async () => {
		const response = sse(
			(async function* () {
				yield await Promise.resolve({ token: "a" });
			})(),
			{ headers: { "Content-Type": "text/plain", "X-Ok": "1" } },
		);

		expect(response.headers).toEqual({ "content-type": "text/event-stream", "x-ok": "1" });
		expect(await readStream(response.stream)).toBe('data: {"token":"a"}\n\n');
	});

	test("a public route capability is part of the shared vocabulary", () => {
		expect(PLUGIN_CAPABILITIES).toContain("httpPublicRoute");
	});

	test("fail emits the full problem envelope the shared schema requires", () => {
		const response = fail(404, "media_file.not_found", { id: "m-1", count: 2, deleted: false, parent: null });

		expect(response.status).toBe(404);
		expect(response.body).toEqual({
			type: "about:blank",
			status: 404,
			statusCode: 404,
			code: "media_file.not_found",
			params: { id: "m-1", count: 2, deleted: false, parent: null },
		});
		expect(Value.Check(ApiErrorResponseSchema, response.body)).toBe(true);
	});

	test("fail drops undefined params so optional scalars stay in the envelope", () => {
		const response = fail(502, "server.unavailable", { status: undefined, id: "m-1" });

		expect(response.body).toEqual({
			type: "about:blank",
			status: 502,
			statusCode: 502,
			code: "server.unavailable",
			params: { id: "m-1" },
		});
		expect(Value.Check(ApiErrorResponseSchema, response.body)).toBe(true);
	});

	test("fail with only undefined params carries no params key, like a call without params", () => {
		for (const response of [fail(502, "server.unavailable", { status: undefined }), fail(502, "server.unavailable", {})]) {
			expect(response.body).toEqual({
				type: "about:blank",
				status: 502,
				statusCode: 502,
				code: "server.unavailable",
			});
			expect(response.body).not.toHaveProperty("params");
			expect(Value.Check(ApiErrorResponseSchema, response.body)).toBe(true);
		}
	});

	test("fail without params carries no params key and still satisfies the envelope", () => {
		const response = fail(503, "playback.blocked");

		expect(response.body).toEqual({
			type: "about:blank",
			status: 503,
			statusCode: 503,
			code: "playback.blocked",
		});
		expect(response.body).not.toHaveProperty("params");
		expect(Value.Check(ApiErrorResponseSchema, response.body)).toBe(true);
	});

	test("a route with string-valued params and query keeps the handler's static types", async () => {
		const definition = route({
			method: "GET",
			path: "/items/:id",
			access: "user",
			params: t.Object({ id: t.String() }),
			query: t.Object({ name: t.String(), nick: t.Optional(t.String()) }),
			body: t.Object({ count: t.Number() }),
			handler: ({ params, query, body }) => {
				const id: string = params.id;
				const name: string = query.name;
				const nick: string | undefined = query.nick;
				const count: number = body.count;

				return ok({ id, name, nick: nick ?? "", count });
			},
		});

		expect(definition.path).toBe("/items/:id");
		expect(
			await definition.handler({
				params: { id: "42" },
				query: { name: "x" },
				headers: {},
				body: { count: 3 },
				isPublic: false,
				user: { id: "u-1", role: "user" },
			}),
		).toEqual({ status: 200, body: { id: "42", name: "x", nick: "", count: 3 } });
	});

	test("route refuses non-string params and query schemas the hosts could never check", () => {
		// Hosts only Check params/query against the raw URL strings, so an
		// integer field can never pass at runtime; the definition must not compile.
		const badQuery = route({
			method: "GET",
			path: "/bad-query",
			access: "user",
			// @ts-expect-error an integer query field is not string-valued wire data
			query: t.Object({ limit: t.Integer() }),
			handler: () => ok(null),
		});
		const badParams = route({
			method: "GET",
			path: "/bad-params/:id",
			access: "user",
			// @ts-expect-error an integer path param is not string-valued wire data
			params: t.Object({ id: t.Integer() }),
			handler: () => ok(null),
		});

		expect(badQuery.path).toBe("/bad-query");
		expect(badParams.path).toBe("/bad-params/:id");
	});

	test("a route definition must declare its access level", () => {
		// There is no default level: the host refuses a route without one, so the definition must not compile.
		// @ts-expect-error access is required on every route definition
		const undeclared = route({ method: "GET", path: "/undeclared", handler: () => ok(null) });

		expect(undeclared.path).toBe("/undeclared");
	});

	test("a hand-built request must state its headers", () => {
		// The host always hands over a record (empty when there are none), so the definition must not compile without one.
		// @ts-expect-error headers is required on every request
		const request: PluginHttpRequest = { params: {}, query: {}, body: null, isPublic: false, user: { id: "u-1", role: "user" } };

		expect(request.headers).toBeUndefined();
	});
});
