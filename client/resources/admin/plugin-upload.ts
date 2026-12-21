import type { InstallCatalogPluginResponse } from "@sdk/common/plugin-catalog";

import { BaseResource } from "../../core/base-resource";
import { NetworkError, ReelVaultError, ReelVaultValidationError, TimeoutError } from "../../core/errors";
import { hasHeader, mergeHeaders, normalizeHeaders } from "../../core/headers";
import { DEFAULT_REQUEST_TIMEOUT_MS, normalizeCount, normalizeStandardMethod, normalizeTimeoutMs } from "../../core/http-client";
import { ensureRequestId } from "../../core/request-id";
import { getAbortReason } from "../../core/retry";
import type { HeadersInput } from "../../core/types";
import { buildUrl } from "../../core/url";

/** Options of one plugin-archive upload. */
export interface InstallPluginArchiveOptions {
	/** Aborting this signal aborts the upload in flight. */
	signal?: AbortSignal | undefined;
	/** Headers for this upload; they win over the client's default headers. */
	headers?: HeadersInput | undefined;
	/**
	 * Upload timeout in milliseconds; defaults to the configured timeout, at
	 * least 120 seconds. The value reaches `XMLHttpRequest.timeout` as given,
	 * so `0` means no timeout there — unlike a fetch request, where a zero
	 * timeout expires immediately. A negative value rejects with
	 * `ReelVaultValidationError` before anything is sent, instead of reaching
	 * `XMLHttpRequest.timeout`, where it has no such meaning.
	 */
	timeoutMs?: number | undefined;
}

interface UploadAttemptSuccess {
	readonly ok: true;
	readonly value: InstallCatalogPluginResponse;
}

interface UploadAttemptFailure {
	readonly ok: false;
	readonly error: ReelVaultError;
	/** The method in effect for the failed send (after request interceptors). */
	readonly method: string;
	readonly tokenSent: string | undefined;
	readonly hasOwnAuthorization: boolean;
	/** The signal in effect for the failed send (after request interceptors), governing a refresh wait. */
	readonly signal: AbortSignal | undefined;
}

type UploadAttempt = UploadAttemptSuccess | UploadAttemptFailure;

const UPLOAD_PATH = "/admin/plugins/uploads";
const MIN_UPLOAD_TIMEOUT_MS = 120_000;

export class AdminPluginUploadClient extends BaseResource {
	/**
	 * Installs (or upgrades) a plugin from a locally uploaded `.zip` / `.tar` /
	 * `.tar.gz` archive. Uses XMLHttpRequest rather than fetch because fetch
	 * exposes no upload-progress events; `onProgress` reports byte counts while
	 * the request body is being sent. Failures use the same structured errors
	 * as every other client request.
	 *
	 * The upload runs through the client's transport policy like every other
	 * request: default and per-call headers merge (per-call wins), the
	 * configured access token fills in only when no authorization was supplied,
	 * request interceptors apply, and a 401 triggers a token refresh and a
	 * resend with a rebuilt form body, up to the configured
	 * `maxTokenRefreshAttempts` times — the same budget the fetch transport
	 * counts down per resend, counted here in this loop alone. Response
	 * interceptors do not run here: they operate on a fetch `Response`, which
	 * this transport never produces. The timeout is `options.timeoutMs` or
	 * the configured timeout, at least 120 seconds (a `timeoutMs` of 0 goes
	 * to `XMLHttpRequest` as-is, where 0 means no timeout, unlike fetch);
	 * aborting the signal in effect after the request interceptors aborts
	 * the upload and rejects with that signal's reason, like the fetch
	 * transport. One platform limit: the
	 * client's configured `credentials: "omit"` cannot cut same-origin
	 * session cookies here — `XMLHttpRequest` sends them for a same-origin
	 * target regardless of `withCredentials` — so `omit` is honored only
	 * cross-origin on this transport.
	 */
	async installPluginArchive(
		file: File,
		onProgress?: (uploadedBytes: number, totalBytes: number) => void,
		options?: InstallPluginArchiveOptions,
	): Promise<InstallCatalogPluginResponse> {
		const requestedTimeoutMs = options?.timeoutMs;
		if (typeof requestedTimeoutMs === "number" && requestedTimeoutMs < 0) {
			// A broken base must not mask the timeout refusal itself: the URL is
			// named only when the base can form one (like the path guard's).
			let url: string | undefined;
			try {
				url = buildUrl(this.config.baseUrl, UPLOAD_PATH).toString();
			} catch {
				url = undefined;
			}

			throw new ReelVaultValidationError(
				[{ path: "timeoutMs", message: "Upload timeoutMs must not be negative", value: requestedTimeoutMs }],
				{ method: "POST", url },
			);
		}
		const defaultTimeoutMs = Math.max(normalizeTimeoutMs(this.config.timeout, DEFAULT_REQUEST_TIMEOUT_MS), MIN_UPLOAD_TIMEOUT_MS);
		const timeoutMs = options?.timeoutMs === undefined ? defaultTimeoutMs : normalizeTimeoutMs(options.timeoutMs, defaultTimeoutMs);
		// The one counter: decremented per resend, exactly as `run()` counts
		// down `refreshAttemptsLeft` for fetch requests. The delegate under
		// `resendAfterUnauthorized` only forwards the same configured budget
		// as resolveUnauthorized's gate; it does not count.
		let refreshAttemptsLeft = normalizeCount(this.config.maxTokenRefreshAttempts, 1);
		// One id per logical upload, chosen before the first send so a 401 resend
		// carries the same id like the fetch transport's retry and refresh resend.
		const requestId = ensureRequestId(this.config.defaultHeaders, normalizeHeaders(options?.headers));

		for (let attempt = 0; ; attempt++) {
			const outcome = await this.#sendArchiveOnce(file, onProgress, options, requestId, timeoutMs, attempt);
			if (outcome.ok) return outcome.value;

			const { error } = outcome;
			if (error.status !== 401 || refreshAttemptsLeft <= 0) throw error;

			// The form body is rebuilt from the same File on every send, so
			// nothing about a previous send is consumed by a resend.
			const shouldResend = await this.resendAfterUnauthorized(error, {
				method: outcome.method,
				path: UPLOAD_PATH,
				signal: outcome.signal,
				timeoutMs,
				tokenSent: outcome.tokenSent,
				hasOwnAuthorization: outcome.hasOwnAuthorization,
			});
			if (!shouldResend) throw error;
			refreshAttemptsLeft--;
		}
	}

	async #sendArchiveOnce(
		file: File,
		onProgress: ((uploadedBytes: number, totalBytes: number) => void) | undefined,
		options: InstallPluginArchiveOptions | undefined,
		requestId: string,
		timeoutMs: number,
		attempt: number,
	): Promise<UploadAttempt> {
		const signal = options?.signal;
		// No aborted check on the caller's signal here: the interceptors run
		// first, and the signal in effect after them alone governs (below) —
		// an interceptor may substitute a fresh one for a pre-aborted caller.
		if (typeof XMLHttpRequest === "undefined") {
			throw new NetworkError(
				"Plugin install upload needs XMLHttpRequest, which this environment does not provide.",
				buildUrl(this.config.baseUrl, UPLOAD_PATH).toString(),
				undefined,
				"POST",
				attempt,
			);
		}

		const tokenSent = this.config.accessToken;
		const requestHeaders = mergeHeaders(this.config.defaultHeaders, normalizeHeaders(options?.headers));
		requestHeaders["x-request-id"] = requestId;
		const callerAuthorization = hasHeader(requestHeaders, "authorization");
		if (tokenSent && !callerAuthorization) requestHeaders.authorization = `Bearer ${tokenSent}`;

		const form = new FormData();
		form.append("file", file);

		let url = buildUrl(this.config.baseUrl, UPLOAD_PATH).toString();
		let requestOptions: RequestInit = { method: "POST", headers: requestHeaders, body: form, signal: signal ?? null };
		for (const interceptor of this.config.requestInterceptors) {
			const result = await interceptor(url, requestOptions);
			url = result.url;
			requestOptions = result.options;
		}

		// As in the fetch transport: an authorization supplied per call, as a
		// default, or by an interceptor is the caller's own credential, and a
		// refresh of the configured token must not resend the upload with it.
		const sentHeaders = normalizeHeaders(requestOptions.headers);
		const configuredAuthorization = tokenSent ? `Bearer ${tokenSent}` : undefined;
		const hasOwnAuthorization =
			callerAuthorization || (sentHeaders.authorization !== undefined && sentHeaders.authorization !== configuredAuthorization);

		// The signal governing this send is the one in effect after the
		// interceptors, like the fetch transport: an interceptor may
		// substitute its own, and from then on it — not the caller's original
		// — aborts the send and supplies the rejection reason.
		const effectiveSignal = requestOptions.signal ?? undefined;
		// The method in effect after the interceptors, like on fetch; the
		// upload's own POST is only the default they start from. It also
		// governs every error this attempt reports, like on fetch, with a
		// standard method upper-cased as the platform sends it and any other
		// method as written.
		const requestedMethod = requestOptions.method ?? "POST";
		const effectiveMethod = normalizeStandardMethod(requestedMethod === "" ? "POST" : requestedMethod);

		if (effectiveSignal?.aborted) throw getAbortReason(effectiveSignal);

		let abortUpload: (() => void) | undefined;
		const raw = await new Promise<{ status: number; statusText: string; responseText: string; requestId: string | undefined }>(
			(resolve, reject) => {
				// Setting the request up can throw the platform's own error
				// (an interceptor's method the platform refuses in `open`, a
				// header it refuses in `setRequestHeader`); like the fetch
				// transport, that surfaces as a structured `NetworkError`
				// with the platform failure as its cause, never bare.
				try {
					const request = new XMLHttpRequest();
					request.open(effectiveMethod, url);
					// Session auth is cookie-based (browsers carry no bearer token) — the
					// cookie must be attached even when the API lives on another origin.
					if (this.config.credentials === "include") request.withCredentials = true;
					for (const [name, value] of Object.entries(sentHeaders)) request.setRequestHeader(name, value);

					request.timeout = timeoutMs;
					abortUpload = () => request.abort();
					effectiveSignal?.addEventListener("abort", abortUpload, { once: true });

					request.upload.addEventListener("progress", (event) => {
						if (event.lengthComputable) onProgress?.(event.loaded, event.total);
					});
					request.addEventListener("load", () => {
						const responseRequestId = request.getResponseHeader("x-request-id") ?? request.getResponseHeader("request-id") ?? requestId;
						resolve({
							status: request.status,
							statusText: request.statusText,
							responseText: request.responseText,
							requestId: responseRequestId,
						});
					});
					request.addEventListener("error", () =>
						reject(
							new NetworkError("Plugin install upload failed — check the server connection.", url, undefined, effectiveMethod, attempt),
						),
					);
					request.addEventListener("timeout", () =>
						reject(new TimeoutError(url, timeoutMs, undefined, { method: effectiveMethod, attempt })),
					);
					// Mirroring the fetch transport: an abort follows the effective
					// signal's own cancellation, so it rejects with that signal's
					// reason (a custom reason included) instead of a generic network
					// failure. Only an abort with no effective signal is a plain
					// aborted upload.
					request.addEventListener("abort", () =>
						reject(
							effectiveSignal?.aborted
								? getAbortReason(effectiveSignal)
								: new NetworkError("Plugin install upload aborted.", url, undefined, effectiveMethod, attempt),
						),
					);

					// An interceptor may replace the form body with its own FormData;
					// any other body cannot carry the archive upload, so the form stands.
					request.send(requestOptions.body instanceof FormData ? requestOptions.body : form);
				} catch (error) {
					reject(
						new NetworkError(
							"Plugin install upload failed — check the server connection.",
							url,
							error instanceof Error ? error : new Error(typeof error === "string" ? error : "Unknown error"),
							effectiveMethod,
							attempt,
						),
					);
				}
			},
		).finally(() => {
			if (effectiveSignal && abortUpload) effectiveSignal.removeEventListener("abort", abortUpload);
		});

		const body = parseJsonBody(raw.responseText);
		// A plain-text error body carries the server's message; keep it in the error.
		const statusText = typeof body === "string" && body.trim() ? body.trim() : raw.statusText;
		if (raw.status >= 200 && raw.status < 300) {
			if (isInstallResponse(body)) return { ok: true, value: body };

			return {
				ok: false,
				error: new ReelVaultError(raw.status, "Invalid plugin install response", body, url, raw.requestId, {
					method: effectiveMethod,
					attempt,
				}),
				method: effectiveMethod,
				tokenSent,
				hasOwnAuthorization,
				signal: effectiveSignal,
			};
		}

		return {
			ok: false,
			error: new ReelVaultError(raw.status, statusText, body, url, raw.requestId, { method: effectiveMethod, attempt }),
			method: effectiveMethod,
			tokenSent,
			hasOwnAuthorization,
			signal: effectiveSignal,
		};
	}
}

function parseJsonBody(text: string | undefined): unknown {
	if (!text) return undefined;

	try {
		return JSON.parse(text) as unknown;
	} catch {
		// Keep plain-text error bodies so their message reaches ReelVaultError.
		return text;
	}
}

function isInstallResponse(value: unknown): value is InstallCatalogPluginResponse {
	return typeof value === "object" && value !== null && "pluginId" in value && "version" in value && "upgraded" in value;
}
