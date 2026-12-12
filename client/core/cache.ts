/**
 * In-flight deduplication for the SDK client.
 *
 * `InFlightDeduper` shares in-flight GET requests with the same key so
 * concurrent callers do not duplicate network work. Response bodies are
 * never retained: once a request settles it is removed from tracking.
 * The deduper is shared globally across every resource of the client
 * (passed down through the shared HttpClient).
 */
export class InFlightDeduper {
	private readonly pending = new Map<string, Promise<unknown>>();

	get(key: string): Promise<unknown> | undefined {
		return this.pending.get(key);
	}

	track(key: string, promise: Promise<unknown>): void {
		this.pending.set(key, promise);
	}

	/** Stops tracking `promise`; a newer request tracked under the same key stays. */
	untrack(key: string, promise: Promise<unknown>): void {
		if (this.pending.get(key) === promise) this.pending.delete(key);
	}
}
