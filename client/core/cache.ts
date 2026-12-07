/**
 * Layered cache for the SDK client.
 *
 * - `InFlightDeduper` shares in-flight GET requests with the same key so
 *   concurrent callers do not duplicate network work.
 * - `TtlCache` stores successful GET results for a bounded time.
 *
 * Both structures are shared globally across every resource of the client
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

	/** Stops tracking `promise`; a newer request tracked under the same key (after `clear`) stays. */
	untrack(key: string, promise: Promise<unknown>): void {
		if (this.pending.get(key) === promise) this.pending.delete(key);
	}

	clear(): void {
		this.pending.clear();
	}
}

export class TtlCache {
	/** Bound: without a cap, distinct URLs accumulate for the process lifetime. */
	private static readonly MAX_ENTRIES = 500;
	/** Second bound on retained payload bytes: 500 large catalog pages would otherwise pin hundreds of MB. */
	private static readonly MAX_BYTES = 32 * 1024 * 1024;
	private readonly store = new Map<string, { value: unknown; expiresAt: number; bytes: number }>();
	private bytes = 0;

	get(key: string): unknown {
		const entry = this.store.get(key);
		if (!entry) return undefined;

		if (entry.expiresAt <= Date.now()) {
			this.store.delete(key);
			this.bytes -= entry.bytes;

			return undefined;
		}

		// A hit makes the entry the most recently used, so eviction drops cold entries first.
		this.store.delete(key);
		this.store.set(key, entry);

		// Clone on read so a caller mutating the resolved value cannot corrupt the
		// cache (and every later caller) for the TTL window.
		return cloneCacheValue(entry.value);
	}

	set(key: string, value: unknown, ttlMs: number): void {
		if (ttlMs <= 0) return;

		const bytes = estimateBytes(value);
		// One payload larger than the whole budget would evict everything and still not fit.
		if (bytes > TtlCache.MAX_BYTES) return;

		const existing = this.store.get(key);
		if (existing) {
			this.bytes -= existing.bytes;
			this.store.delete(key); // refresh insertion order (LRU)
		} else if (this.store.size >= TtlCache.MAX_ENTRIES) {
			this.evictOldest();
		}
		while (this.bytes + bytes > TtlCache.MAX_BYTES) this.evictOldest();

		this.store.set(key, { value, expiresAt: Date.now() + ttlMs, bytes });
		this.bytes += bytes;
	}

	delete(key: string): void {
		const entry = this.store.get(key);
		if (entry) this.bytes -= entry.bytes;
		this.store.delete(key);
	}

	clear(): void {
		this.store.clear();
		this.bytes = 0;
	}

	private evictOldest(): void {
		const oldest = this.store.keys().next().value;
		if (oldest === undefined) return;
		const entry = this.store.get(oldest);
		if (entry) this.bytes -= entry.bytes;
		this.store.delete(oldest);
	}
}

/** Approximate retained bytes; exact enough to bound the cache without walking the heap. */
function estimateBytes(value: unknown): number {
	if (value === null || value === undefined) return 0;
	if (typeof value === "string") return value.length * 2;
	if (typeof value === "number" || typeof value === "boolean") return 8;
	if (typeof value === "function" || typeof value === "symbol") return 16;
	if (value instanceof Blob) return value.size;

	try {
		return JSON.stringify(value).length;
	} catch {
		// Cycles or BigInt: charge a placeholder rather than refusing the entry.
		return 1024;
	}
}

const UNCLONEABLE = Symbol("uncloneable");

function isUnknownArray(value: unknown): value is unknown[] {
	if (!Array.isArray(value)) return false;

	return true;
}

function isPlainRecord(value: object): value is Record<string, unknown> {
	const prototype: unknown = Object.getPrototypeOf(value);

	return prototype === Object.prototype || prototype === null;
}

function assertCloned<T>(_value: unknown, _witness?: Partial<T>): asserts _value is T {
	return;
}

/**
 * Clones plain JSON-shaped data (API payloads) without the overhead of
 * `structuredClone`. Returns `UNCLONEABLE` for anything else (Date, Map, Blob,
 * typed arrays, cycles, class instances) so the caller falls back.
 */
function clonePlainValue(value: unknown, seen: WeakSet<object>): unknown {
	if (value === null || typeof value !== "object") return value;
	if (seen.has(value)) return UNCLONEABLE;
	seen.add(value);

	if (isUnknownArray(value)) {
		const result: unknown[] = [];
		for (let index = 0; index < value.length; index++) {
			if (!(index in value)) {
				result.length = index + 1;
				continue;
			}
			const cloned = clonePlainValue(value[index], seen);
			if (cloned === UNCLONEABLE) return UNCLONEABLE;
			result[index] = cloned;
		}

		return result;
	}

	if (!isPlainRecord(value)) return UNCLONEABLE;

	const result: Record<string, unknown> = {};
	for (const key of Object.keys(value)) {
		const cloned = clonePlainValue(value[key], seen);
		if (cloned === UNCLONEABLE) return UNCLONEABLE;
		result[key] = cloned;
	}

	return result;
}

function cloneCacheValue<T>(value: T): T {
	if (value === null || typeof value !== "object") return value;

	const cloned = clonePlainValue(value, new WeakSet());
	if (cloned !== UNCLONEABLE) {
		assertCloned<T>(cloned);

		return cloned;
	}

	try {
		return structuredClone(value);
	} catch {
		// Non-cloneable payload (e.g. a Blob) — return as-is rather than throwing.
		return value;
	}
}
