import type { HealthLive, HealthStatus } from "@sdk/common/health";
import { BaseResource } from "../core/base-resource";
import { ReelVaultError } from "../core/errors";
import type { QueryParams, RequestOptions } from "../core/types";

/** Options of {@link HealthClient.check}: the per-request transport options plus `fresh`. */
export interface HealthCheckOptions extends RequestOptions {
	/**
	 * Sends `?fresh=true`: the server bypasses its cached probe result and
	 * runs the live subsystem checks. Admin only — the server ignores the
	 * flag for other callers and answers from the cache as usual.
	 */
	fresh?: boolean | undefined;
}

export class HealthClient extends BaseResource {
	/**
	 * Health probe without retries: a degraded server answers 503 with a
	 * `HealthStatus` body, and that body resolves here — degraded is data,
	 * not a failure. A 503 whose body is not a `HealthStatus` rejects like
	 * any other failed request. With `fresh: true` the server runs its
	 * probes live instead of answering from its cache.
	 */
	check(options?: HealthCheckOptions): Promise<HealthStatus> {
		return this.probe("/health", options, options?.fresh ? { fresh: true } : undefined);
	}

	/**
	 * Process liveness probe without retries — cheap and dependency-free (for
	 * container/orchestrator health checks), so a dead process answers at once
	 * instead of after the retry backoff.
	 */
	live(requestOptions?: RequestOptions): Promise<HealthLive> {
		return this._get("/health/live", {
			skipRetry: true,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * Readiness probe — answers 503 until the database responds. Like
	 * `check()`, a 503 carrying a `HealthStatus` body resolves with that body
	 * (no retries); only an unreachable or malformed answer rejects.
	 */
	ready(requestOptions?: RequestOptions): Promise<HealthStatus> {
		return this.probe("/health/ready", requestOptions);
	}

	private async probe(path: string, requestOptions?: RequestOptions, query?: QueryParams): Promise<HealthStatus> {
		try {
			return await this._get<HealthStatus>(path, {
				query,
				skipRetry: true,
				signal: requestOptions?.signal,
				timeout: requestOptions?.timeoutMs,
				headers: requestOptions?.headers,
			});
		} catch (error) {
			if (error instanceof ReelVaultError && error.status === 503 && isHealthStatus(error.data)) return error.data;

			throw error;
		}
	}
}

/** The `HealthStatus` shape, checked without pulling a schema validator into the client. */
function isHealthStatus(value: unknown): value is HealthStatus {
	if (!isRecord(value)) return false;
	if (value.status !== "ok" && value.status !== "degraded") return false;
	if (
		typeof value.timestamp !== "string" ||
		Number.isNaN(Date.parse(value.timestamp)) ||
		typeof value.uptime !== "number" ||
		!Number.isFinite(value.uptime)
	)
		return false;
	if (typeof value.environment !== "string") return false;
	if (value.apiContractVersion !== undefined && typeof value.apiContractVersion !== "string") return false;
	if (!Array.isArray(value.subsystems)) return false;

	return value.subsystems.every((subsystem) => isSubsystemStatus(subsystem));
}

function isSubsystemStatus(value: unknown): boolean {
	if (!isRecord(value)) return false;
	if (typeof value.name !== "string") return false;
	if (value.status !== "healthy" && value.status !== "degraded" && value.status !== "unavailable") return false;

	return value.message === undefined || typeof value.message === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
