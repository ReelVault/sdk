/**
 * Token-refresh mutex.
 *
 * When concurrent requests get a 401, only the first calls `onTokenExpired`;
 * the rest await the same shared promise. This prevents a refresh stampede and
 * repeated hits on the auth endpoint.
 */
export class TokenManager {
	private refreshPromise: Promise<string | undefined> | null = null;

	refresh(refresher: (signal?: AbortSignal) => Promise<string> | string, signal?: AbortSignal): Promise<string | undefined> {
		// The first caller's signal governs the shared refresh: later callers
		// join the same promise, so aborting a waiter does not cancel the
		// refresh for the others.
		if (this.refreshPromise !== null) return this.refreshPromise;

		const promise = (async () => {
			// Yield once, so a refresher that throws synchronously settles after
			// `refreshPromise` is stored and the `finally` below can clear it.
			await Promise.resolve();
			try {
				const token = await refresher(signal);

				return typeof token === "string" && token.length > 0 ? token : undefined;
			} finally {
				this.refreshPromise = null;
			}
		})();
		this.refreshPromise = promise;

		return promise;
	}
}
