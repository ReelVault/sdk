import { describe, expect, test } from "bun:test";

import { Type as t } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

import { ApiErrorResponseSchema } from "../common/api";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginHttpMethod, PluginHttpRequest, PluginHttpStream, PluginHttpUser, PluginRoutePathSegment } from "./http";
import {
	fail,
	matchPluginRouteSegments,
	normalizePluginRouteRequestPath,
	ok,
	parsePluginRoutePath,
	PLUGIN_HTTP_METHODS,
	PLUGIN_ROUTE_PARAMETER_NAME_PATTERN,
	PLUGIN_ROUTE_PATH_SEGMENT_PATTERN,
	pluginRouteSegmentsConflict,
	route,
	sse,
} from "./http";
import { PLUGIN_CAPABILITIES } from "./vocabulary";

/** Compile probes: `bun run check-types` pins the caller identity's additive display-name fields. */
type _HttpUserShape = IsAssignable<
	{
		id: string;
		role: string;
		name?: string | undefined;
		profileId?: string | undefined;
		profileName?: string | undefined;
	},
	PluginHttpUser
>;
type _HttpUserShapeExact = IsAssignable<
	PluginHttpUser,
	{
		id: string;
		role: string;
		name?: string | undefined;
		profileId?: string | undefined;
		profileName?: string | undefined;
	}
>;
type _HttpUserNameNotString = IsAssignable<{ id: string; role: string; name: number }, PluginHttpUser>;
type _HttpUserProfileNameNotString = IsAssignable<{ id: string; role: string; profileName: number }, PluginHttpUser>;
const _httpUserProbes: [_HttpUserShape, _HttpUserShapeExact, _HttpUserNameNotString, _HttpUserProfileNameNotString] = [
	true,
	true,
	false,
	false,
];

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

/** Parses a fixture path that must be well-formed, for the conflict and matching tables below. */
function mustParseSegments(path: string): readonly PluginRoutePathSegment[] {
	const parsed = parsePluginRoutePath(path);
	if (!parsed.ok) throw new Error(`fixture path was refused: ${path}`);
	return parsed.segments;
}

describe("plugin route path grammar", () => {
	test("the segment patterns pin the production grammar", () => {
		expect(PLUGIN_ROUTE_PARAMETER_NAME_PATTERN.source).toBe("^[A-Za-z][A-Za-z0-9_]*$");
		expect(PLUGIN_ROUTE_PATH_SEGMENT_PATTERN.source).toBe("^[A-Za-z0-9._-]+$");
	});

	test("well-formed paths parse into literal and parameter segments, the root included", () => {
		const valid: Array<[string, PluginRoutePathSegment[]]> = [
			["/", []],
			["/items", [{ type: "literal", value: "items" }]],
			[
				"/items/:itemId/settings/:section_2",
				[
					{ type: "literal", value: "items" },
					{ type: "parameter", name: "itemId" },
					{ type: "literal", value: "settings" },
					{ type: "parameter", name: "section_2" },
				],
			],
			[
				"/a-b_c.d/:A9",
				[
					{ type: "literal", value: "a-b_c.d" },
					{ type: "parameter", name: "A9" },
				],
			],
		];

		for (const [path, segments] of valid) {
			expect(parsePluginRoutePath(path)).toEqual({ ok: true, segments });
		}
	});

	test("malformed paths refuse with plugin.route_path_invalid and the production message", () => {
		const invalid: Array<[string, string]> = [
			["", "Plugin HTTP route path must start with '/'"],
			["items", "Plugin HTTP route path must start with '/'"],
			["/items/", "Plugin HTTP route path must not end with '/'"],
			["//", "Plugin HTTP route path must not end with '/'"],
			["/items//42", "Plugin HTTP route has an invalid path segment: "],
			["/items/:", "Plugin HTTP route has an invalid parameter: :"],
			["/items/:1bad", "Plugin HTTP route has an invalid parameter: :1bad"],
			["/items/:_id", "Plugin HTTP route has an invalid parameter: :_id"],
			["/items/:bad-name", "Plugin HTTP route has an invalid parameter: :bad-name"],
			["/items/:id/:id", "Plugin HTTP route has an invalid parameter: :id"],
			["/items/bad segment", "Plugin HTTP route has an invalid path segment: bad segment"],
			["/items/café", "Plugin HTTP route has an invalid path segment: café"],
			["/items/%20", "Plugin HTTP route has an invalid path segment: %20"],
			["/items/:café", "Plugin HTTP route has an invalid parameter: :café"],
		];

		for (const [path, message] of invalid) {
			expect(parsePluginRoutePath(path)).toEqual({ ok: false, refusal: { code: "plugin.route_path_invalid", message } });
		}
	});

	test("two paths conflict exactly when one request could match both", () => {
		const conflicts: Array<[string, string]> = [
			["/items/:id", "/items/:id"],
			["/items/:id", "/items/:name"],
			["/items/:id", "/items/new"],
			["/items/new", "/items/:id"],
			["/", "/"],
			["/a/:b/c", "/a/x/:d"],
		];
		for (const [left, right] of conflicts) {
			expect(pluginRouteSegmentsConflict(mustParseSegments(left), mustParseSegments(right))).toBe(true);
		}

		const distinct: Array<[string, string]> = [
			["/items/:id", "/items/:id/extra"],
			["/items/new", "/items/old"],
			["/", "/items"],
			["/a/:b/c", "/a/x/d"],
		];
		for (const [left, right] of distinct) {
			expect(pluginRouteSegmentsConflict(mustParseSegments(left), mustParseSegments(right))).toBe(false);
		}
	});

	test("request paths split into raw segments with slashes trimmed and empties dropped, without decoding", () => {
		expect(normalizePluginRouteRequestPath("/")).toEqual([]);
		expect(normalizePluginRouteRequestPath("")).toEqual([]);
		expect(normalizePluginRouteRequestPath("/items/")).toEqual(["items"]);
		expect(normalizePluginRouteRequestPath("//items//42//")).toEqual(["items", "42"]);
		expect(normalizePluginRouteRequestPath("/items/café")).toEqual(["items", "café"]);
		expect(normalizePluginRouteRequestPath("/items/%20")).toEqual(["items", "%20"]);
	});

	test("matching captures parameters verbatim and refuses length, literal and empty-segment mismatches", () => {
		const byId = mustParseSegments("/items/:id");
		expect(matchPluginRouteSegments(byId, ["items", "42"])).toEqual({ id: "42" });
		expect(matchPluginRouteSegments(byId, ["items", "%20"])).toEqual({ id: "%20" });
		expect(matchPluginRouteSegments(byId, ["items", "café"])).toEqual({ id: "café" });
		expect(matchPluginRouteSegments(byId, ["other", "42"])).toBeUndefined();
		expect(matchPluginRouteSegments(byId, ["items"])).toBeUndefined();
		expect(matchPluginRouteSegments(byId, ["items", "42", "extra"])).toBeUndefined();
		expect(matchPluginRouteSegments(byId, ["items", ""])).toBeUndefined();

		expect(matchPluginRouteSegments(mustParseSegments("/"), [])).toEqual({});
		expect(matchPluginRouteSegments(mustParseSegments("/items/new"), ["items", "new"])).toEqual({});
		expect(matchPluginRouteSegments(mustParseSegments("/items/new"), ["items", "old"])).toBeUndefined();
	});
});
