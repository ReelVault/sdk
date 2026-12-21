import { Value } from "@sinclair/typebox/value";

import type { Logger } from "../../common/logger";
import { PLUGIN_ROUTE_TIMEOUT_MS } from "../../common/plugin-runtime-limits";
import {
	matchPluginRouteSegments,
	normalizePluginRouteRequestPath,
	parsePluginRoutePath,
	type PluginHttpMethod,
	type PluginHttpRoute,
	type PluginHttpUser,
} from "../../plugin/http";
import type { PluginJobContext, PluginJobDefinition, PluginScheduledTaskDefinition } from "../../plugin/jobs";
import { fail, PluginTestHostError } from "../errors";
import { isPluginHttpResponse, toError, withTimeout } from "../helpers";
import type {
	PluginTestHostAdminProfileRestrictedResolver,
	PluginTestHostJobOptions,
	PluginTestHostRouteRequest,
	PluginTestHostRouteResponse,
	PluginTestHostRouteUser,
} from "../types";
import { jobWorkerId, normalizeJobTimeout, normalizeRunAttempt, serializeJobData, taskWorkerId } from "./jobs";

export function resolveRoute(
	routes: readonly PluginHttpRoute[],
	method: PluginHttpMethod,
	path: string,
): { route: PluginHttpRoute; params: Record<string, string> } | undefined {
	const requestSegments = normalizePluginRouteRequestPath(path);
	for (const route of routes) {
		if (route.method !== method) continue;
		// Registered routes passed the shared grammar at registration; an
		// unparsable entry (only possible through direct array mutation) never matches.
		const parsed = parsePluginRoutePath(route.path);
		if (!parsed.ok) continue;
		const params = matchPluginRouteSegments(parsed.segments, requestSegments);
		if (params) return { route, params };
	}

	return undefined;
}

/** Credentials that authenticate the caller; like production, a handler never sees them. */
const CALLER_CREDENTIAL_HEADERS: ReadonlySet<string> = new Set(["authorization", "cookie", "x-api-key"]);

/** Hop-by-hop / security-sensitive response headers the server never sends, mirroring its production list. */
const FORBIDDEN_PLUGIN_RESPONSE_HEADERS: ReadonlySet<string> = new Set([
	"set-cookie",
	"set-cookie2",
	"content-length",
	"content-encoding",
	"transfer-encoding",
	"connection",
	"keep-alive",
	"upgrade",
	"te",
	"trailer",
	"proxy-authenticate",
	"proxy-authorization",
	"host",
]);

/**
 * Normalizes hand-built headers the way production does. The `withheld` names are dropped first —
 * matched on the raw name lower-cased, without trimming, exactly like the production filters — so a
 * withheld header's value is never validated. The survivors then go through `Headers`: names
 * lower-cased, duplicate spellings merged into one comma-joined value, values trimmed. An invalid
 * surviving name or value refuses through `onInvalid` instead of surfacing the constructor's error.
 */
export function normalizePluginHeaders(
	headers: Readonly<Record<string, string>> | undefined,
	withheld: ReadonlySet<string>,
	onInvalid: (cause: Error) => never,
): Record<string, string> {
	const survivors: Record<string, string> = {};
	for (const [name, value] of Object.entries(headers ?? {})) {
		if (!withheld.has(name.toLowerCase())) survivors[name] = value;
	}

	let normalized: Headers;
	try {
		normalized = new Headers(survivors);
	} catch (cause) {
		return onInvalid(toError(cause));
	}

	return Object.fromEntries(normalized.entries());
}

function assertRoutePart(route: PluginHttpRoute, part: "params" | "query", value: unknown): void {
	const schema = part === "params" ? route.params : route.query;
	if (schema && !Value.Check(schema, value)) {
		fail("validation", "plugin.route_request_invalid", `Plugin HTTP ${part} did not match its schema`, { part });
	}
}

/**
 * The caller identity a handler (or the simulated request context) sees:
 * public routes and missing callers are the explicit anonymous
 * `{ id: "", role: "public" }`, and the test-only dispatch facts
 * (`apiKeyScope`, `storedRole`) never cross into it — production forwards
 * only id, role (defaulted to `"user"` when the session carries none), the
 * caller's display name and the active profile (id and name).
 */
export function toPluginHttpUser(user: PluginTestHostRouteUser | undefined, isPublic: boolean): PluginHttpUser {
	if (isPublic || !user) return { id: "", role: "public" };

	return {
		id: user.id,
		role: user.role ?? "user",
		...(user.name ? { name: user.name } : {}),
		...(user.profileId ? { profileId: user.profileId } : {}),
		...(user.profileName ? { profileName: user.profileName } : {}),
	};
}

/** Resolves one registered route, validates the request and runs its handler under the route timeout budget. */
export async function callRoute(
	routes: readonly PluginHttpRoute[],
	method: PluginHttpMethod,
	path: string,
	request: PluginTestHostRouteRequest = {},
	routeTimeoutMs: number = PLUGIN_ROUTE_TIMEOUT_MS,
	isAdminProfileRestricted?: PluginTestHostAdminProfileRestrictedResolver,
): Promise<PluginTestHostRouteResponse> {
	const resolved = resolveRoute(routes, method, path);
	if (!resolved) {
		fail("not_found", "plugin.route_not_found", `Plugin route ${method} ${path} is not registered`, { method, path });
	}
	const { route } = resolved;
	const access = route.access;
	const isPublic = access === "public";
	// A missing user is an explicit anonymous caller ({ id: "", role: "public" }),
	// never an invented signed-in one; public routes do not see a caller identity
	// even when a session is present. A non-public route therefore refuses an
	// anonymous (or empty-id) call exactly like production, which maps its
	// codeless denials to `plugin.route_forbidden`.
	const suppliedUser = request.user;
	const user = toPluginHttpUser(suppliedUser, isPublic);
	if (!isPublic) {
		if (!suppliedUser?.id) {
			fail("forbidden", "plugin.route_forbidden", `Plugin route ${method} ${path} requires ${access} access`, {
				access,
				method,
				path,
			});
		}
		if (access === "admin") {
			// Production order: a read-only API key never acts as its creator-administrator,
			// before the role check; the stored role is the fallback when the session
			// role is not admin; only then does the profile policy lock admin access.
			if (suppliedUser.apiKeyScope === "read_only") {
				fail("forbidden", "api_key.read_only", "This API key is read-only");
			}
			if (suppliedUser.role !== "admin" && suppliedUser.storedRole !== "admin") {
				fail("forbidden", "plugin.route_forbidden", `Plugin route ${method} ${path} requires ${access} access`, {
					access,
					method,
					path,
				});
			}
			if (isAdminProfileRestricted && (await isAdminProfileRestricted(suppliedUser.profileId))) {
				fail("forbidden", "auth.admin_profile_restricted", "This profile's policy does not allow admin access");
			}
		}
	}
	const params: Record<string, string> = { ...request.params, ...resolved.params };
	const query: Readonly<Record<string, string>> = request.query ?? {};
	assertRoutePart(route, "params", params);
	assertRoutePart(route, "query", query);
	let body = request.body;
	if (route.body) {
		try {
			body = Value.Parse(route.body, body);
		} catch (cause) {
			fail("validation", "plugin.route_request_invalid", "Plugin HTTP body did not match its schema", toError(cause), {
				part: "body",
			});
		}
	}
	const response = await withTimeout(
		() =>
			route.handler({
				params,
				query,
				body,
				headers: normalizePluginHeaders(request.headers, CALLER_CREDENTIAL_HEADERS, (cause) =>
					fail("validation", "plugin.route_request_invalid", "Plugin HTTP headers did not match its schema", cause, { part: "headers" }),
				),
				rawBody: request.rawBody,
				isPublic,
				user,
			}),
		routeTimeoutMs,
	);
	if (!isPluginHttpResponse(response)) {
		fail("validation", "plugin.route_response_invalid", "Plugin HTTP route must return a response object");
	}
	// Streams are not buffered or schema-checked; only a buffered body is.
	if (route.response && response.stream === undefined && !Value.Check(route.response, response.body)) {
		fail("validation", "plugin.route_response_schema", "Plugin HTTP response did not match its schema", { method, path });
	}

	return {
		status: response.status ?? 200,
		// Like production's `Response`: survivors are normalized through `Headers`
		// (merged, trimmed, validated) and the stripped names dropped.
		headers: normalizePluginHeaders(response.headers, FORBIDDEN_PLUGIN_RESPONSE_HEADERS, (cause) =>
			fail("validation", "plugin.route_response_invalid", "Plugin HTTP response headers did not match its schema", cause),
		),
		body: response.body,
		...(response.stream === undefined ? {} : { stream: response.stream }),
	};
}

/** Runs a registered job handler with a production-shaped context. */
export async function runJob(
	jobs: readonly PluginJobDefinition[],
	logger: Logger,
	nextTaskId: () => string,
	onProgress: (entry: { name: string; taskId: string; percent: number }) => void,
	name: string,
	data: unknown,
	options?: PluginTestHostJobOptions,
	jobTimeoutMs?: number,
): Promise<unknown> {
	const job = jobs.find((candidate) => candidate.name === name || (candidate.name !== undefined && jobWorkerId(candidate.name) === name));
	if (job?.name === undefined) fail("validation", "plugin.job_not_registered", `Plugin job "${name}" is not registered`, { job: name });
	const jobName = job.name;
	const taskId = nextTaskId();
	const controller = new AbortController();
	const context: PluginJobContext = {
		taskId,
		name: jobName,
		data: serializeJobData(data, jobName),
		attempt: normalizeRunAttempt(options?.attempt),
		signal: controller.signal,
		logger,
		updateProgress: (percent: number): Promise<void> => {
			if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
				fail("validation", "plugin.job_progress_invalid", `Plugin job "${name}" reported an invalid progress percent`, {
					job: name,
					percent,
				});
			}
			onProgress({ name, taskId, percent });
			return Promise.resolve();
		},
		...(options?.operationId === undefined ? {} : { operationId: options.operationId }),
	};

	// The definition's own timeout wins, like production (floored and clamped
	// to the shared [1, 24h] registration range); otherwise the host budget
	// applies. On expiry the job's signal aborts and the run rejects even if
	// the handler never settles.
	const timeoutMs = normalizeJobTimeout(job.options?.timeoutMs) ?? jobTimeoutMs;
	const running = (async (): Promise<unknown> => await job.handler(context))();
	if (timeoutMs === undefined) return await running;

	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		const deadline = new Promise<never>((_resolve, reject) => {
			timer = setTimeout(() => {
				controller.abort();
				reject(
					new PluginTestHostError("internal", "plugin.job_timeout", `Plugin job "${name}" timed out after ${timeoutMs}ms`, undefined, {
						job: name,
					}),
				);
			}, timeoutMs);
		});

		return await Promise.race([running, deadline]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}

/**
 * Runs a registered scheduled task's handler under the host's job budget —
 * a scheduled task is a worker job in production, killed at the same
 * default timeout — so a handler that never settles rejects with
 * `plugin.job_timeout` (params `{ task }`, as `runJob` answers `{ job }`)
 * instead of hanging the test.
 */
export async function runTask(tasks: readonly PluginScheduledTaskDefinition[], id: string, timeoutMs?: number): Promise<unknown> {
	const task = tasks.find(
		(candidate) => candidate.id === id || (candidate.id !== undefined && taskWorkerId(candidate.id) === taskWorkerId(id)),
	);
	if (!task) fail("not_found", "plugin.task_not_found", `Plugin scheduled task "${id}" is not registered`, { task: id });

	const running = (async (): Promise<unknown> => await task.run())();
	if (timeoutMs === undefined) return await running;

	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		const deadline = new Promise<never>((_resolve, reject) => {
			timer = setTimeout(() => {
				reject(
					new PluginTestHostError(
						"internal",
						"plugin.job_timeout",
						`Plugin scheduled task "${id}" timed out after ${timeoutMs}ms`,
						undefined,
						{ task: id },
					),
				);
			}, timeoutMs);
		});

		return await Promise.race([running, deadline]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}
