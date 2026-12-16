/**
 * UUID v4 generator that also works in **non-secure contexts**.
 *
 * `crypto.randomUUID` is only exposed in secure contexts; ReelVault is supported
 * over plain-HTTP LAN origins (`http://<ip>:3030`), where it is `undefined`.
 * `crypto.getRandomValues` remains available there, so fall back to building the
 * v4 UUID by hand from it — never from `Math.random`.
 */
interface CryptoLike {
	randomUUID?: (() => string) | undefined;
	getRandomValues?: ((array: Uint8Array) => Uint8Array) | undefined;
}

/**
 * The platform `crypto`, or `undefined` where the runtime has none. The
 * declared return type says so plainly because the platform type promises
 * `globalThis.crypto` is always present, which runtimes without it do not
 * honour — reading its methods directly would throw a TypeError there
 * instead of reaching the named error in `safeUuid`.
 */
function currentCrypto(): CryptoLike | undefined {
	return globalThis.crypto;
}

export function safeUuid(): string {
	const cryptoRef = currentCrypto();
	if (typeof cryptoRef?.randomUUID === "function") return cryptoRef.randomUUID();
	if (cryptoRef === undefined || typeof cryptoRef.getRandomValues !== "function") {
		throw new Error("safeUuid: crypto.getRandomValues is unavailable in this environment");
	}

	const bytes = cryptoRef.getRandomValues(new Uint8Array(16));
	bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40; // version 4
	bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // variant 10
	const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
