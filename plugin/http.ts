import type { Static, TSchema } from "@sinclair/typebox";

import type { ErrorCode } from "../common/errors";
import type { PluginValidationRefusal } from "./validation";

/**
 * Host-provided outbound HTTP. Signature-compatible with `fetch`, but the host
 * SSRF-guards every hop (protocol allowlist, private-address rejection,
 * redirect validation) — do not assume the global `fetch` extensions.
 */
export type PluginFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export const PLUGIN_HTTP_METHODS = ["DELETE", "GET", "PATCH", "POST", "PUT"] as const;

export type PluginHttpMethod = (typeof PLUGIN_HTTP_METHODS)[number];

/**
 * Route authorization levels (enforced by the host on every request):
 * - `"admin"`  — requires the admin role;
 * - `"user"`   — any authenticated user (the plugin scopes resources itself);
 * - `"public"` — no session required. Registering one needs the explicit
 *   `httpPublicRoute` capability, which an administrator must grant.
 *
 * Every route must declare exactly one level: the host refuses to register
 * a route without one.
 */
export const PLUGIN_ROUTE_ACCESS_LEVELS = ["admin", "public", "user"] as const;

export const PLUGIN_ROUTE_ACCESS_LEVEL_SET: ReadonlySet<string> = new Set(PLUGIN_ROUTE_ACCESS_LEVELS);

export type PluginRouteAccess = (typeof PLUGIN_ROUTE_ACCESS_LEVELS)[number];

export interface PluginHttpUser {
	id: string;
	role: string;
	/**
	 * The caller's display name (the account's `name`). Absent on `public`
	 * routes, whose user is always the empty `{ id: "", role: "public" }`.
	 */
	name?: string | undefined;
	/**
	 * The caller's active profile on `user` and `admin` routes, when one is
	 * active. Absent when no profile is active, and on `public` routes, whose
	 * user is always the empty `{ id: "", role: "public" }` with no profile.
	 */
	profileId?: string | undefined;
	/**
	 * The active profile's display name (the profile's `name`), when one is
	 * active. Absent with `profileId` and on `public` routes.
	 */
	profileName?: string | undefined;
}

export interface PluginHttpRequest<TBody = unknown, TQuery = Readonly<Record<string, string>>, TParams = Readonly<Record<string, string>>> {
	params: TParams;
	query: TQuery;
	/**
	 * Request headers keyed by lower-case name; the host strips the caller's
	 * credentials. Always present (an empty record when there are none), so a
	 * hand-built request must pass it explicitly — `headers: {}` when none.
	 */
	headers: Readonly<Record<string, string>>;
	body: TBody;
	/** Exact request bytes, bounded by the host. Use this for signature verification. */
	rawBody?: Uint8Array | undefined;
	/**
	 * True for routes registered with `access: "public"`; hosts always set it,
	 * so a hand-built request (a fixture, a direct handler call in a test)
	 * must pass it explicitly — `false` for an authenticated route.
	 */
	isPublic: boolean;
	/** Public routes always receive `{ id: "", role: "public" }` with no name or profile. */
	user: PluginHttpUser;
}

/** A response body delivered incrementally instead of being buffered. */
export type PluginHttpStream = ReadableStream<Uint8Array> | AsyncIterable<Uint8Array>;

export interface PluginHttpResponse {
	status?: number | undefined;
	headers?: Record<string, string> | undefined;
	body?: unknown;
	/** When set, the host sends this stream instead of `body` (no buffering). */
	stream?: PluginHttpStream | undefined;
}

/**
 * An inbound route registered by a plugin.
 *
 * `body`/`query`/`params` are TypeBox schemas — when present, the host checks
 * the request against them before the handler runs: `body` is parsed (and
 * handed over as the parsed, statically-typed value), while `params` and
 * `query` are only checked and reach the handler as the raw string values —
 * so a `params`/`query` schema in a `route()` definition must be string-valued.
 * `response` is optional; when omitted any serialisable body is returned as-is.
 */
export interface PluginHttpRoute<TBody = unknown, TQuery = Readonly<Record<string, string>>, TParams = Readonly<Record<string, string>>> {
	method: PluginHttpMethod;
	path: string;
	/** Required authorization level (see {@link PluginRouteAccess}); the host refuses a route that does not declare one. */
	access: PluginRouteAccess;
	body?: TSchema | undefined;
	query?: TSchema | undefined;
	params?: TSchema | undefined;
	response?: TSchema | undefined;
	handler(request: PluginHttpRequest<TBody, TQuery, TParams>): PluginHttpResponse | Promise<PluginHttpResponse>;
}

type StaticOr<TValue, TDefault> = TValue extends TSchema ? Static<TValue> : TDefault;

/**
 * Hosts only `Check` `params`/`query` and hand the handler the raw URL
 * strings, so a schema whose values are not strings can never pass that check
 * against a real request. Intersecting the schema with this guard keeps the
 * inference of the schema itself while refusing non-string fields (a number,
 * an object, …) at the definition site — the handler's `StaticOr` type then
 * describes values that can actually arrive. An optional string field is
 * string-valued on the wire, hence `string | undefined` in the target record.
 */
type StringValued<TValue> = [StaticOr<TValue, Readonly<Record<string, string>>>] extends [Readonly<Record<string, string | undefined>>]
	? TSchema
	: never;

export interface RouteDefinition<
	TBody extends TSchema | undefined = undefined,
	TQuery extends TSchema | undefined = undefined,
	TParams extends TSchema | undefined = undefined,
> {
	method: PluginHttpMethod;
	path: string;
	/** Required authorization level (see {@link PluginRouteAccess}); the host refuses a route that does not declare one. */
	access: PluginRouteAccess;
	body?: TBody | undefined;
	query?: (TQuery & StringValued<TQuery>) | undefined;
	params?: (TParams & StringValued<TParams>) | undefined;
	response?: TSchema | undefined;
	handler(
		request: PluginHttpRequest<
			StaticOr<TBody, unknown>,
			StaticOr<TQuery, Readonly<Record<string, string>>>,
			StaticOr<TParams, Readonly<Record<string, string>>>
		>,
	): PluginHttpResponse | Promise<PluginHttpResponse>;
}

/** Identity helper that carries the TypeBox schemas' static types into the handler. */
export function route<
	TBody extends TSchema | undefined = undefined,
	TQuery extends TSchema | undefined = undefined,
	TParams extends TSchema | undefined = undefined,
>(
	definition: RouteDefinition<TBody, TQuery, TParams>,
): PluginHttpRoute<
	StaticOr<TBody, unknown>,
	StaticOr<TQuery, Readonly<Record<string, string>>>,
	StaticOr<TParams, Readonly<Record<string, string>>>
> {
	return definition;
}

/**
 * The plugin route path grammar, shared by the server registry and the test
 * host so both accept and refuse exactly the same route paths. It is pure
 * string grammar: nothing here percent-decodes (or otherwise
 * transport-decodes) a path — segments compare exactly as written, and any
 * `%` sequence stays the raw characters it arrived as, so decoding the
 * request URL remains the transport's job, outside the grammar.
 */

/** A route parameter name: an ASCII letter followed by letters, digits or underscores. */
export const PLUGIN_ROUTE_PARAMETER_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

/** A literal route path segment: ASCII letters and digits, plus `.`, `_` or `-`. */
export const PLUGIN_ROUTE_PATH_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;

/** One parsed route path segment: a fixed literal, or a named `:parameter`. */
export type PluginRoutePathSegment = { type: "literal"; value: string } | { type: "parameter"; name: string };

/** The outcome of parsing a route path: its segments, or the `plugin.route_path_invalid` refusal. */
export type PluginRoutePathParseResult =
	| { readonly ok: true; readonly segments: readonly PluginRoutePathSegment[] }
	| { readonly ok: false; readonly refusal: PluginValidationRefusal };

function routePathRefusal(message: string): PluginRoutePathParseResult {
	return { ok: false, refusal: { code: "plugin.route_path_invalid", message } };
}

/**
 * Parses a declared route path into segments, in the production grammar: the
 * path must start with `/`, must not end with `/` (the root `/` itself is
 * the only exception, with zero segments), every literal segment must match
 * {@link PLUGIN_ROUTE_PATH_SEGMENT_PATTERN}, and every `:parameter` name
 * must match {@link PLUGIN_ROUTE_PARAMETER_NAME_PATTERN} and appear once.
 * Callers map the refusal onto their own error type (`DomainError` on the
 * server, `PluginTestHostError` in the test host).
 */
export function parsePluginRoutePath(path: string): PluginRoutePathParseResult {
	if (!path.startsWith("/")) return routePathRefusal("Plugin HTTP route path must start with '/'");

	if (path === "/") return { ok: true, segments: [] };

	if (path.endsWith("/")) return routePathRefusal("Plugin HTTP route path must not end with '/'");

	const parameterNames = new Set<string>();
	const segments: PluginRoutePathSegment[] = [];

	for (const segment of path.slice(1).split("/")) {
		if (segment.startsWith(":")) {
			const name = segment.slice(1);
			if (!PLUGIN_ROUTE_PARAMETER_NAME_PATTERN.test(name) || parameterNames.has(name)) {
				return routePathRefusal(`Plugin HTTP route has an invalid parameter: ${segment}`);
			}

			parameterNames.add(name);
			segments.push({ type: "parameter", name });
			continue;
		}

		if (!PLUGIN_ROUTE_PATH_SEGMENT_PATTERN.test(segment)) {
			return routePathRefusal(`Plugin HTTP route has an invalid path segment: ${segment}`);
		}

		segments.push({ type: "literal", value: segment });
	}

	return { ok: true, segments };
}

/**
 * Whether two parsed route paths (same method is the caller's check) could
 * match the same request: same segment count, and no position where both
 * sides are different literals — a parameter on either side matches
 * anything, whatever its name.
 */
export function pluginRouteSegmentsConflict(left: readonly PluginRoutePathSegment[], right: readonly PluginRoutePathSegment[]): boolean {
	if (left.length !== right.length) return false;

	for (const [index, segment] of left.entries()) {
		const other = right[index];
		if (!other) return false;
		if (segment.type === "literal" && other.type === "literal" && segment.value !== other.value) return false;
	}

	return true;
}

const PLUGIN_ROUTE_REQUEST_SLASHES = /^\/+|\/+$/g;

/**
 * Splits a request path into its raw segments: leading and trailing slashes
 * trimmed, the rest split on `/`, empty pieces dropped — so `/`, `` and
 * `//a//b//` read as `[]`, `[]` and `["a", "b"]`. Segments stay exactly as
 * written (no percent-decoding); decoding the URL is the transport's job.
 */
export function normalizePluginRouteRequestPath(path: string): string[] {
	return path.replaceAll(PLUGIN_ROUTE_REQUEST_SLASHES, "").split("/").filter(Boolean);
}

/**
 * Matches parsed route segments against raw request segments (see
 * {@link normalizePluginRouteRequestPath}): equal lengths, every literal
 * equal, parameters capturing their segment verbatim. Returns the captured
 * params, or `undefined` when the request does not match — including an
 * empty request segment, which no parameter accepts.
 */
export function matchPluginRouteSegments(
	segments: readonly PluginRoutePathSegment[],
	requestSegments: readonly string[],
): Record<string, string> | undefined {
	if (segments.length !== requestSegments.length) return undefined;

	const params: Record<string, string> = {};
	for (const [index, segment] of segments.entries()) {
		const value = requestSegments[index];
		if (!value) return undefined;

		if (segment.type === "literal" && segment.value !== value) return undefined;

		if (segment.type === "parameter") params[segment.name] = value;
	}

	return params;
}

export function ok(body?: unknown, options?: { headers?: Record<string, string> }): PluginHttpResponse {
	if (options?.headers) return { status: 200, headers: options.headers, body };

	return { status: 200, body };
}

export function created(body?: unknown): PluginHttpResponse {
	return { status: 201, body };
}

/**
 * An error response in the shared problem envelope (`ApiErrorResponse`):
 * `type`/`status` are the required RFC 9457 members (`about:blank` — no URI is
 * registered for plugin codes), `statusCode` stays as the compat field, and
 * `params` carries only the scalar interpolation values the envelope admits.
 * Entries valued `undefined` are dropped, so an optional scalar may be passed
 * as-is instead of being conditionalised at every call site; when none remain,
 * the `params` key is omitted entirely, as in a call without params.
 * `status` should be an error status: the envelope requires `statusCode`
 * between 400 and 599, so a call such as `fail(200, …)` produces a body that
 * does not satisfy `ApiErrorResponseSchema` (the `status` member itself
 * carries no range — `statusCode` is the gate). `code` must be a catalogued
 * `ErrorCode` for the body to satisfy that schema.
 */
export function fail(
	status: number,
	code: ErrorCode,
	params?: Readonly<Record<string, string | number | boolean | null | undefined>>,
): PluginHttpResponse {
	const definedParams = params ? Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined)) : undefined;

	return {
		status,
		body: {
			type: "about:blank",
			status,
			statusCode: status,
			code,
			...(definedParams && Object.keys(definedParams).length > 0 ? { params: definedParams } : {}),
		},
	};
}

/**
 * Streams JSON-serialisable events as Server-Sent Events. Each event is written
 * as `data: <json>\n\n`; the host forwards the stream without buffering it.
 */
export function sse(events: AsyncIterable<unknown>, options?: { headers?: Record<string, string> | undefined }): PluginHttpResponse {
	const encoder = new TextEncoder();
	const iterator = events[Symbol.asyncIterator]();
	const stream = new ReadableStream<Uint8Array>({
		async pull(controller) {
			const next = await iterator.next();
			if (next.done) {
				await iterator.return?.();
				controller.close();
				return;
			}
			controller.enqueue(encoder.encode(`data: ${JSON.stringify(next.value)}\n\n`));
		},
		async cancel() {
			await iterator.return?.();
		},
	});

	const headers = new Headers(options?.headers ?? {});
	headers.set("content-type", "text/event-stream");

	return { status: 200, headers: Object.fromEntries(headers.entries()), stream };
}
