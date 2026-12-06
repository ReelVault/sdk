import { expect, setSystemTime, test } from "bun:test";
import { checkProperty, custom } from "../../tests/helpers/property.helper";
import { TtlCache } from "./cache";

type CacheOperation =
	| { kind: "set"; key: string; value: { n: number }; ttlMs: number }
	| { kind: "get"; key: string }
	| { kind: "delete"; key: string }
	| { kind: "clear" }
	| { kind: "advance"; ms: number };

test("keeps at most 500 entries and evicts the least recently used", () => {
	const cache = new TtlCache();
	for (let index = 0; index < 500; index++) cache.set(`key-${index}`, index, 60_000);

	// Touch the oldest entry: it must survive the next insert instead of key-1.
	expect(cache.get("key-0")).toBe(0);
	cache.set("key-500", 500, 60_000);

	expect(cache.get("key-0")).toBe(0);
	expect(cache.get("key-1")).toBeUndefined();
	expect(cache.get("key-500")).toBe(500);
});

test("a hit hands out a clone, so mutating it cannot corrupt later reads", () => {
	const cache = new TtlCache();
	cache.set("k", { n: 1 }, 60_000);

	const first = cache.get("k") as { n: number };
	first.n = 99;

	expect(cache.get("k")).toEqual({ n: 1 });
});

test("matches the reference TTL + LRU model over random operation sequences", () => {
	let now = 1_000_000;
	const MAX_ENTRIES = 500;

	try {
		checkProperty(
			custom((random) => {
				const key = () => `k${Math.floor(random() * 8)}`;

				return {
					operations: Array.from({ length: 1 + Math.floor(random() * 30) }, (): CacheOperation => {
						const pick = Math.floor(random() * 5);
						if (pick === 0)
							return { kind: "set", key: key(), value: { n: Math.floor(random() * 100) }, ttlMs: Math.floor(random() * 40) - 5 };
						if (pick === 1) return { kind: "get", key: key() };
						if (pick === 2) return { kind: "delete", key: key() };
						if (pick === 3) return { kind: "clear" };

						return { kind: "advance", ms: Math.floor(random() * 20) };
					}),
				};
			}),
			({ operations }) => {
				now = 1_000_000;
				setSystemTime(new Date(now));

				const cache = new TtlCache();
				const model = new Map<string, { value: { n: number }; expiresAt: number }>();

				const modelGet = (key: string): { n: number } | undefined => {
					const entry = model.get(key);
					if (!entry) return undefined;
					if (entry.expiresAt <= now) {
						model.delete(key);

						return undefined;
					}

					model.delete(key);
					model.set(key, entry);

					return entry.value;
				};

				const evictOldest = (): void => {
					const oldest = model.keys().next().value;
					if (oldest !== undefined) model.delete(oldest);
				};

				for (const operation of operations) {
					switch (operation.kind) {
						case "set":
							if (operation.ttlMs <= 0) break;
							if (model.has(operation.key)) model.delete(operation.key);
							else if (model.size >= MAX_ENTRIES) evictOldest();
							model.set(operation.key, { value: operation.value, expiresAt: now + operation.ttlMs });
							cache.set(operation.key, operation.value, operation.ttlMs);
							break;
						case "get":
							expect(cache.get(operation.key)).toEqual(modelGet(operation.key));
							break;
						case "delete":
							cache.delete(operation.key);
							model.delete(operation.key);
							break;
						case "clear":
							cache.clear();
							model.clear();
							break;
						case "advance":
							now += operation.ms;
							setSystemTime(new Date(now));
							break;
						default:
							throw new Error(`Unhandled operation: ${JSON.stringify(operation)}`);
					}

					for (const key of ["k0", "k1", "k2", "k3", "k4", "k5", "k6", "k7"]) {
						expect(cache.get(key)).toEqual(modelGet(key));
					}
				}
			},
			{ runs: 200, seed: 0x54544c43 },
		);
	} finally {
		setSystemTime();
	}
});

test("a non-positive ttl stores nothing", () => {
	const cache = new TtlCache();
	cache.set("k", 1, 0);
	cache.set("k", 1, -5);

	expect(cache.get("k")).toBeUndefined();
});
