import { describe, expect, test } from "bun:test";

import { safeUuid } from "./uuid";

const realCrypto = globalThis.crypto;

const V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Runs `work` with `globalThis.crypto` replaced, restoring the real one afterwards. */
async function withCrypto<T>(value: unknown, work: () => Promise<T> | T): Promise<T> {
	Object.defineProperty(globalThis, "crypto", { value, configurable: true, writable: true });
	try {
		return await work();
	} finally {
		Object.defineProperty(globalThis, "crypto", { value: realCrypto, configurable: true, writable: true });
	}
}

describe("safeUuid", () => {
	test("generates distinct RFC 4122 version-4 UUIDs", () => {
		const ids = Array.from({ length: 50 }, () => safeUuid());

		for (const id of ids) expect(id).toMatch(V4_PATTERN);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test("prefers crypto.randomUUID when the platform provides it", async () => {
		const id = await withCrypto(
			{
				randomUUID: () => "native-uuid",
				getRandomValues: () => {
					throw new Error("getRandomValues must not be called");
				},
			},
			() => safeUuid(),
		);

		expect(id).toBe("native-uuid");
	});

	test("builds a version-4 UUID from crypto.getRandomValues when randomUUID is absent, as on a plain-HTTP origin", async () => {
		const zeroBytes = await withCrypto(
			{
				getRandomValues: (target: Uint8Array) => {
					target.fill(0);
					return target;
				},
			},
			() => safeUuid(),
		);
		const filledBytes = await withCrypto(
			{
				getRandomValues: (target: Uint8Array) => {
					target.fill(0xff);
					return target;
				},
			},
			() => safeUuid(),
		);

		expect(zeroBytes).toBe("00000000-0000-4000-8000-000000000000");
		expect(filledBytes).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
	});

	test("refuses when crypto offers neither randomUUID nor getRandomValues", async () => {
		await expect(withCrypto({}, () => safeUuid())).rejects.toThrow("crypto.getRandomValues is unavailable");
	});

	test("refuses with the named error when crypto itself is absent", async () => {
		await expect(withCrypto(undefined, () => safeUuid())).rejects.toThrow("crypto.getRandomValues is unavailable");
	});
});
