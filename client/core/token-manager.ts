import { getAbortReason } from "./retry";

/** A refresh abandoned because its budget ran out; the client surfaces it as its public timeout error. */
export class TokenRefreshTimeoutError extends Error {
	readonly timeoutMs: number;

	constructor(timeoutMs: number) {
		super(`Token refresh timed out after ${timeoutMs}ms`);
		this.name = "TokenRefreshTimeoutError";
		this.timeoutMs = timeoutMs;
	}

	toJSON(): Record<string, unknown> {
		return {
			name: this.name,
			message: this.message,
			timeoutMs: this.timeoutMs,
		};
	}
}

/**
 * Runs one refresh raced against the first caller's abort signal and timeout
 * budget: a refresher that ignores the signal (the type allows it) or never
 * settles still loses when either fires, and its late settlement is dropped
 * by the race instead of reaching any waiter.
 */
async function refreshWithDeadline(
	refresher: (signal?: AbortSignal) => Promise<string> | string,
	signal: AbortSignal | undefined,
	timeoutMs: number | undefined,
): Promise<string> {
	let rejectAbandon!: (error: unknown) => void;
	const abandon = new Promise<never>((_resolve, reject) => {
		rejectAbandon = reject;
	});
	const onAbort = () => {
		if (signal) rejectAbandon(getAbortReason(signal));
	};
	signal?.addEventListener("abort", onAbort, { once: true });
	const timer =
		timeoutMs === undefined || !Number.isFinite(timeoutMs)
			? undefined
			: setTimeout(() => rejectAbandon(new TokenRefreshTimeoutError(timeoutMs)), timeoutMs);

	try {
		if (signal?.aborted) onAbort();

		return await Promise.race([(async () => refresher(signal))(), abandon]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
		signal?.removeEventListener("abort", onAbort);
	}
}

/**
 * Token-refresh mutex.
 *
 * When concurrent requests get a 401, only the first calls `onTokenExpired`;
 * the rest await the same shared promise. This prevents a refresh stampede and
 * repeated hits on the auth endpoint.
 *
 * The signal and timeout budget supplied with the first refresh govern it: a
 * waiter's abort does not cancel it for the others, but that first caller's
 * abort or budget expiry rejects it for every waiter — each waiter surfaces
 * that rejection as the cause of its own 401. Abandoning a refresh clears the
 * shared promise (identity-checked), so the next 401 starts a fresh refresh
 * even while the abandoned refresher is still pending; the late settlement
 * of an abandoned refresher is ignored, and a second refresh may therefore
 * run in parallel with it (the stampede guard holds only among refreshes
 * that were not abandoned).
 */
export class TokenManager {
	private refreshPromise: Promise<string | undefined> | null = null;

	refresh(
		refresher: (signal?: AbortSignal) => Promise<string> | string,
		signal?: AbortSignal,
		timeoutMs?: number,
	): Promise<string | undefined> {
		if (this.refreshPromise !== null) return this.refreshPromise;

		// Filled right after the refresh starts; the `finally` below runs after the first await.
		const tracked: { promise?: Promise<string | undefined> } = {};
		const promise = (async () => {
			// Yield once, so a refresher that throws synchronously settles after
			// `refreshPromise` is stored and the `finally` below can clear it.
			await Promise.resolve();
			try {
				const token = await refreshWithDeadline(refresher, signal, timeoutMs);

				return typeof token === "string" && token.length > 0 ? token : undefined;
			} finally {
				// Identity-checked: a newer refresh stored after this one was
				// abandoned stays; only the promise still tracked is cleared.
				if (tracked.promise && this.refreshPromise === tracked.promise) this.refreshPromise = null;
			}
		})();
		tracked.promise = promise;
		this.refreshPromise = promise;

		return promise;
	}
}
