/**
 * Pure SDK helper for verifying signed inbound webhooks.
 *
 * This is not a host capability: a plugin registers an ordinary `httpRoute`
 * and calls this verifier itself. The signature is HMAC-SHA256 over the
 * canonical input from {@link webhookSignatureInput} — the Unix-seconds
 * timestamp header, a `.`, then the exact raw request body — so the timestamp
 * is authenticated along with the body. The helper compares signatures in
 * constant time, checks the timestamp against an injectable clock and keeps a
 * bounded cache of accepted deliveries so the same delivery cannot be replayed
 * while it is still fresh.
 */

const encoder = new TextEncoder();

/** Default header names; both are looked up case-insensitively. */
const DEFAULT_TIMESTAMP_HEADER = "x-webhook-timestamp";
const DEFAULT_SIGNATURE_HEADER = "x-webhook-signature";
const DEFAULT_TOLERANCE_SECONDS = 300;
const DEFAULT_MAX_SKEW_SECONDS = 60;

const SHA256_PREFIX = /^sha256=/i;
const HEX_SIGNATURE = /^[0-9a-fA-F]{64}$/;
const BASE64_SIGNATURE = /^[A-Za-z0-9+/]{43}=?$/;
const HEX_PAIR = /../g;
const UNIX_SECONDS = /^\d+$/;

/** Default bound of the replay cache; override with `maxCachedNonces`. */
export const WEBHOOK_REPLAY_CACHE_LIMIT = 2048;

/**
 * Canonical signed bytes for a webhook delivery: the decimal Unix-seconds
 * timestamp, `.`, then the exact raw body bytes. Sign
 * `HMAC-SHA256(secret, webhookSignatureInput(timestamp, body))` and send the
 * timestamp in the timestamp header and the digest in the signature header, so
 * changing the timestamp invalidates the signature.
 */
export function webhookSignatureInput(timestamp: number, body: WebhookBody): Uint8Array<ArrayBuffer> {
	if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
		throw new RangeError("Webhook signature timestamp must be a positive safe integer");
	}
	const prefix = encoder.encode(`${timestamp}.`);
	const bytes = bodyBytes(body);
	const input = new Uint8Array(prefix.length + bytes.length);
	input.set(prefix);
	input.set(bytes, prefix.length);

	return input;
}

/** Header containers accepted by {@link WebhookVerifier.verify}. */
export type WebhookHeaderSource =
	| Readonly<Record<string, string | readonly string[] | undefined>>
	| { get(name: string): string | null | undefined };

/** Raw request bytes; strings are encoded as UTF-8 before hashing. */
export type WebhookBody = string | Uint8Array | ArrayBuffer;

export type WebhookVerifyErrorCode =
	/** The timestamp header is missing or empty. */
	| "missing_timestamp"
	/** The timestamp is not a positive integer number of Unix seconds. */
	| "invalid_timestamp"
	/** The timestamp is older than `toleranceSeconds`. */
	| "stale_timestamp"
	/** The timestamp is further ahead than `maxSkewSeconds` (clock skew). */
	| "future_timestamp"
	/** The signature header is missing or empty. */
	| "missing_signature"
	/** No hex or base64 SHA-256 signature could be decoded from the header. */
	| "invalid_signature"
	/** The decoded signature does not match the signed timestamp and body. */
	| "signature_mismatch"
	/** This exact signed delivery (timestamp and body) was already accepted (replay). */
	| "replay_detected"
	/** The signing key could not be imported or used (for example, Web Crypto is unavailable). */
	| "key_unavailable";

export type WebhookVerificationResult =
	| { readonly ok: true; readonly timestamp: number }
	| { readonly ok: false; readonly code: WebhookVerifyErrorCode; readonly message: string };

export interface CreateWebhookVerifierOptions {
	/** Shared secret used as the HMAC key; never logged or returned. */
	secret: string;
	/** Maximum age of a timestamp in seconds (default 300). Zero accepts only the current second. */
	toleranceSeconds?: number | undefined;
	/** Maximum future timestamp in seconds, to allow for clock skew (default 60). Zero allows none. */
	maxSkewSeconds?: number | undefined;
	/** Injectable clock for deterministic tests; defaults to the current time. */
	now?: Date | (() => Date) | undefined;
	/** Replay-cache capacity in accepted signatures (default 2048, minimum 1). */
	maxCachedNonces?: number | undefined;
}

export interface WebhookVerifyInput {
	headers: WebhookHeaderSource;
	body: WebhookBody;
	/** Defaults to `x-webhook-timestamp`. */
	timestampHeader?: string | undefined;
	/** Defaults to `x-webhook-signature`. Accepts hex, base64 and `sha256=`-prefixed values. */
	signatureHeader?: string | undefined;
}

export interface WebhookVerifier {
	verify(input: WebhookVerifyInput): Promise<WebhookVerificationResult>;
}

function nonNegativeNumber(value: number | undefined, fallback: number, name: string): number {
	if (value === undefined) return fallback;
	if (!Number.isFinite(value) || value < 0) throw new RangeError(`${name} must be a non-negative finite number`);

	return Math.floor(value);
}

/** A capacity of zero would accept a delivery and forget it at once, leaving replay undetected. */
function positiveCapacity(value: number | undefined, fallback: number, name: string): number {
	if (value === undefined) return fallback;
	if (!Number.isFinite(value) || value < 1) throw new RangeError(`${name} must be at least 1`);

	return Math.floor(value);
}

function isHeaderGetter(headers: WebhookHeaderSource): headers is { get(name: string): string | null | undefined } {
	return "get" in headers && typeof headers.get === "function";
}

function readHeader(headers: WebhookHeaderSource, name: string): string | undefined {
	if (isHeaderGetter(headers)) return headers.get(name) ?? undefined;

	const wanted = name.toLowerCase();
	for (const [key, value] of Object.entries(headers)) {
		if (key.toLowerCase() !== wanted || value === undefined) continue;

		return typeof value === "string" ? value : value.join(", ");
	}

	return undefined;
}

function bodyBytes(body: WebhookBody): Uint8Array<ArrayBuffer> {
	if (typeof body === "string") return encoder.encode(body);
	if (body instanceof Uint8Array) return new Uint8Array(body);

	return new Uint8Array(body);
}

function toHex(bytes: Uint8Array): string {
	return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function decodeSignature(token: string): Uint8Array | undefined {
	const value = token.trim().replace(SHA256_PREFIX, "");
	if (HEX_SIGNATURE.test(value)) {
		const pairs = value.match(HEX_PAIR) ?? [];

		return Uint8Array.from(pairs, (pair) => Number.parseInt(pair, 16));
	}
	if (BASE64_SIGNATURE.test(value)) {
		try {
			const bytes = Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

			return bytes.length === 32 ? bytes : undefined;
		} catch {
			return undefined;
		}
	}

	return undefined;
}

/** Lengths are public; all 32 bytes are compared regardless of where they differ. */
function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
	if (left.length !== right.length) return false;
	let difference = 0;
	for (let index = 0; index < left.length; index++) {
		difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
	}

	return difference === 0;
}

function failure(code: WebhookVerifyErrorCode, message: string): WebhookVerificationResult {
	return { ok: false, code, message };
}

export function createWebhookVerifier(options: CreateWebhookVerifierOptions): WebhookVerifier {
	if (typeof options.secret !== "string" || options.secret.length === 0) {
		throw new TypeError("A webhook verifier needs a non-empty secret");
	}
	const tolerance = nonNegativeNumber(options.toleranceSeconds, DEFAULT_TOLERANCE_SECONDS, "toleranceSeconds");
	const skew = nonNegativeNumber(options.maxSkewSeconds, DEFAULT_MAX_SKEW_SECONDS, "maxSkewSeconds");
	const capacity = positiveCapacity(options.maxCachedNonces, WEBHOOK_REPLAY_CACHE_LIMIT, "maxCachedNonces");
	const clock = options.now ?? (() => new Date());
	const seen = new Set<string>();
	let keyPromise: Promise<CryptoKey> | undefined;

	const signingKey = async (): Promise<CryptoKey> => {
		try {
			// A missing `crypto.subtle` throws here and is caught below; a rejected
			// import is not cached either — the catch clears the promise so the
			// next verify retries the import.
			keyPromise ??= crypto.subtle.importKey("raw", encoder.encode(options.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);

			return await keyPromise;
		} catch (cause) {
			keyPromise = undefined;
			throw cause;
		}
	};

	return {
		async verify(input: WebhookVerifyInput): Promise<WebhookVerificationResult> {
			const current = typeof clock === "function" ? clock() : clock;
			const nowMs = current.getTime();
			if (!Number.isFinite(nowMs)) throw new RangeError("The webhook verifier clock returned an invalid date");
			const nowSeconds = Math.floor(nowMs / 1000);

			const rawTimestamp = readHeader(input.headers, input.timestampHeader ?? DEFAULT_TIMESTAMP_HEADER);
			if (rawTimestamp === undefined || rawTimestamp.trim() === "") return failure("missing_timestamp", "Missing webhook timestamp");
			const timestampText = rawTimestamp.trim();
			if (!UNIX_SECONDS.test(timestampText)) return failure("invalid_timestamp", "Timestamp must be Unix seconds");
			const timestamp = Number(timestampText);
			if (!Number.isSafeInteger(timestamp) || timestamp <= 0) return failure("invalid_timestamp", "Timestamp is out of range");

			const age = nowSeconds - timestamp;
			if (age > tolerance) return failure("stale_timestamp", "Webhook timestamp is too old");
			if (age < -skew) return failure("future_timestamp", "Webhook timestamp is too far in the future");

			const rawSignature = readHeader(input.headers, input.signatureHeader ?? DEFAULT_SIGNATURE_HEADER);
			if (rawSignature === undefined || rawSignature.trim() === "") {
				return failure("missing_signature", "Missing webhook signature");
			}
			const candidates = rawSignature
				.split(",")
				.map((token) => decodeSignature(token))
				.filter((token): token is Uint8Array => token !== undefined);
			if (candidates.length === 0) return failure("invalid_signature", "Signature must be a SHA-256 hex or base64 digest");

			let digest: Uint8Array;
			try {
				digest = new Uint8Array(await crypto.subtle.sign("HMAC", await signingKey(), webhookSignatureInput(timestamp, input.body)));
			} catch {
				return failure("key_unavailable", "The webhook signing key is unavailable");
			}
			if (!candidates.some((candidate) => constantTimeEqual(digest, candidate))) {
				return failure("signature_mismatch", "Webhook signature does not match the signed timestamp and body");
			}

			const nonce = `${timestamp}.${toHex(digest)}`;
			if (seen.has(nonce)) return failure("replay_detected", "Webhook delivery was already accepted");
			seen.add(nonce);
			while (seen.size > capacity) {
				const oldest = seen.values().next();
				if (oldest.done) break;
				seen.delete(oldest.value);
			}

			return { ok: true, timestamp };
		},
	};
}
