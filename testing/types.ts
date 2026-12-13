import type { PluginHttpStream, PluginHttpUser } from "../plugin/http";
import type { PluginOperationPhase } from "../plugin/manifest";
import type { PluginOperationId } from "../plugin/operations";
import type { PluginRoomMessage } from "../plugin/realtime";
import type { PluginEnqueueOptions } from "../plugin/types";
import type { PluginCapabilityName } from "../plugin/vocabulary";

export interface EnqueuedPluginJob {
	name: string;
	data: unknown;
	options?: PluginEnqueueOptions | undefined;
}

/** One operation interception recorded by the test host. */
export interface PluginOperationRegistration {
	id: PluginOperationId;
	phase: PluginOperationPhase;
}

/** Capabilities the plugin declares in `plugin.json`; an omitted set keeps the old permissive host. */
export type PluginTestHostConfig = Readonly<Record<string, unknown>> & {
	declaredCapabilities?: readonly PluginCapabilityName[] | undefined;
	/** Clock for room expiry and rate windows, in milliseconds since the epoch; defaults to `Date.now`. */
	now?: (() => number) | undefined;
	/** Stored notifications per day before `plugin.notifications.rate_limited`; defaults to the server's 100. A muted notification spends no slot. */
	notificationsPerDay?: number | undefined;
	/**
	 * Budget for one test-driver `runJob`, in milliseconds: on expiry the job's
	 * signal aborts and the run rejects with `plugin.job_timeout`. Defaults to
	 * 300000, the production worker default; a job definition's own `timeoutMs`
	 * wins when it sets one.
	 */
	jobTimeoutMs?: number | undefined;
};

/** Inputs a test supplies to `callRoute`; only method and path are required. */
export interface PluginTestHostRouteRequest {
	params?: Readonly<Record<string, string>> | undefined;
	query?: Readonly<Record<string, string>> | undefined;
	body?: unknown;
	rawBody?: Uint8Array | undefined;
	headers?: Readonly<Record<string, string>> | undefined;
	user?: PluginHttpUser | undefined;
}

/** The response the test host returns from `callRoute`. */
export interface PluginTestHostRouteResponse {
	status: number;
	headers: Record<string, string>;
	body: unknown;
	/**
	 * A live streaming payload, forwarded unbuffered. When a handler supplies
	 * both `body` and `stream`, both are preserved: `body` is the buffered value
	 * and `stream` is what the production host would send to the client.
	 */
	stream?: PluginHttpStream | undefined;
}

/** One realtime call captured by the test host; `target` holds the user, profile or session id. */
export interface PluginRealtimeCapture {
	target?: string | undefined;
	/** Production-shaped event name: `plugin:test-plugin:<event>`. */
	type: string;
	/** The unprefixed event name the plugin passed to the host. */
	rawType: string;
	payload: unknown;
}

/** One room message the test host delivered, with the users it targeted. */
export interface PluginRoomCapture {
	/** Fixed production-shaped event name: `plugin:test-plugin:room`. */
	readonly type: string;
	readonly payload: PluginRoomMessage;
	readonly targets: readonly string[];
}

/** Optional driver inputs for `runJob`; the registration API is unchanged. */
export interface PluginTestHostJobOptions {
	operationId?: string | undefined;
}

/** Seeded result for `ffmpeg.runAnalyse`; unset means the host's success stub. */
export interface PluginTestHostFfmpegAnalyseResult {
	exitCode: number;
	stdout?: Uint8Array | undefined;
	stderr?: string | undefined;
}
