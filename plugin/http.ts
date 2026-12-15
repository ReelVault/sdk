import type { Static, TSchema } from "@sinclair/typebox";
import type { ErrorCode } from "../common/errors";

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
	 * The caller's active profile on `user` and `admin` routes, when one is
	 * active. Absent when no profile is active, and on `public` routes, whose
	 * user is always the empty `{ id: "", role: "public" }` with no profile.
	 */
	profileId?: string | undefined;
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
	/** Public routes always receive `{ id: "", role: "public" }`. */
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
