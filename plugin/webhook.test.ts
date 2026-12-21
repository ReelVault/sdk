import { describe, expect, test } from "bun:test";

import type { IsAssignable } from "../tests/helpers/is-assignable";
import { createWebhookVerifier, webhookSignatureInput, type WebhookVerifyErrorCode } from "./webhook";

// Checked by `bun run check-types`; no runtime assertion can fail independently.
const _webhookProbes: [IsAssignable<"replay_detected", WebhookVerifyErrorCode>, IsAssignable<"replay", WebhookVerifyErrorCode>] = [
	true,
	false,
];

const SECRET = "webhook-secret";
const BODY = '{"event":"media.file.ready","metadataId":"metadata-1"}';
const now = new Date("2026-11-29T12:00:00.000Z");
const timestamp = Math.floor(now.getTime() / 1000);

async function signHex(body: string, at = timestamp, secret = SECRET): Promise<string> {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${at}.${body}`)));

	return [...signature].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function headersFor(hex: string, at = timestamp): Readonly<Record<string, string>> {
	return { "X-Webhook-Timestamp": String(at), "x-webhook-signature": `sha256=${hex}` };
}

describe("webhook signature verifier", () => {
	test("accepts a correctly signed delivery in hex and base64", async () => {
		const hexVerifier = createWebhookVerifier({ secret: SECRET, now });
		const base64Verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const base64 = Buffer.from(hex, "hex").toString("base64");

		expect(await hexVerifier.verify({ headers: headersFor(hex), body: BODY })).toEqual({ ok: true, timestamp });
		expect(await base64Verifier.verify({ headers: headersFor(base64), body: BODY })).toEqual({ ok: true, timestamp });
	});

	test("accepts Headers objects and custom header names with raw bytes", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const headers = new Headers({ "x-hook-time": String(timestamp), "x-hook-sig": hex });

		const result = await verifier.verify({
			headers,
			body: new TextEncoder().encode(BODY),
			timestampHeader: "x-hook-time",
			signatureHeader: "x-hook-sig",
		});
		expect(result).toEqual({ ok: true, timestamp });
	});

	test("rejects a tampered body with a stable signature_mismatch code", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const result = await verifier.verify({ headers: headersFor(hex), body: `${BODY} ` });

		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.code).toBe("signature_mismatch");
	});

	test("rejects stale and future timestamps even with a valid signature", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const stale = await verifier.verify({ headers: headersFor(await signHex(BODY, timestamp - 400), timestamp - 400), body: BODY });
		const future = await verifier.verify({ headers: headersFor(await signHex(BODY, timestamp + 100), timestamp + 100), body: BODY });

		expect(stale.ok).toBe(false);
		expect(future.ok).toBe(false);
		if (!stale.ok) expect(stale.code).toBe("stale_timestamp");
		if (!future.ok) expect(future.code).toBe("future_timestamp");
	});

	test("rejects missing and malformed headers before hashing", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const missingTimestamp = await verifier.verify({ headers: { "x-webhook-signature": hex }, body: BODY });
		const invalidTimestamp = await verifier.verify({
			headers: { "x-webhook-timestamp": "yesterday", "x-webhook-signature": hex },
			body: BODY,
		});
		const missingSignature = await verifier.verify({ headers: { "x-webhook-timestamp": String(timestamp) }, body: BODY });
		const invalidSignature = await verifier.verify({
			headers: { ...headersFor(hex), "x-webhook-signature": "not-a-digest" },
			body: BODY,
		});

		for (const result of [missingTimestamp, invalidTimestamp, missingSignature, invalidSignature]) {
			expect(result.ok).toBe(false);
		}
		if (!missingTimestamp.ok) expect(missingTimestamp.code).toBe("missing_timestamp");
		if (!invalidTimestamp.ok) expect(invalidTimestamp.code).toBe("invalid_timestamp");
		if (!missingSignature.ok) expect(missingSignature.code).toBe("missing_signature");
		if (!invalidSignature.ok) expect(invalidSignature.code).toBe("invalid_signature");
	});

	test("rejects a replayed delivery and a replay with a modified timestamp", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const nextBody = `${BODY}-next`;
		const nextHex = await signHex(nextBody);

		expect(await verifier.verify({ headers: headersFor(hex), body: BODY })).toEqual({ ok: true, timestamp });
		const replay = await verifier.verify({ headers: headersFor(hex), body: BODY });
		expect(replay.ok).toBe(false);
		if (!replay.ok) expect(replay.code).toBe("replay_detected");
		const retimestamped = await verifier.verify({ headers: headersFor(hex, timestamp + 30), body: BODY });
		expect(retimestamped.ok).toBe(false);
		if (!retimestamped.ok) expect(retimestamped.code).toBe("signature_mismatch");
		expect(await verifier.verify({ headers: headersFor(nextHex), body: nextBody })).toEqual({ ok: true, timestamp });
	});

	test("rejects a captured delivery replayed under a fresh timestamp on an empty cache", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const result = await verifier.verify({ headers: headersFor(hex, timestamp + 30), body: BODY });

		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.code).toBe("signature_mismatch");
	});

	test("rejects a body-only signature and signs the timestamp with the body", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
		const bodyOnly = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(BODY)));
		const bodyOnlyHex = [...bodyOnly].map((byte) => byte.toString(16).padStart(2, "0")).join("");
		const result = await verifier.verify({ headers: headersFor(bodyOnlyHex), body: BODY });

		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.code).toBe("signature_mismatch");
	});

	test("webhookSignatureInput prefixes the timestamp to the raw body bytes", () => {
		const expected = new TextEncoder().encode(`${timestamp}.${BODY}`);
		expect(webhookSignatureInput(timestamp, BODY)).toEqual(expected);
		expect(webhookSignatureInput(timestamp, new TextEncoder().encode(BODY))).toEqual(expected);
		expect(() => webhookSignatureInput(0, BODY)).toThrow(RangeError);
		expect(() => webhookSignatureInput(1.5, BODY)).toThrow(RangeError);
	});

	test("bounds the replay cache and evicts the oldest accepted signature", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now, maxCachedNonces: 1 });
		const first = await signHex(BODY);
		const second = await signHex(`${BODY}-2`);

		expect(await verifier.verify({ headers: headersFor(first), body: BODY })).toEqual({ ok: true, timestamp });
		expect(await verifier.verify({ headers: headersFor(second), body: `${BODY}-2` })).toEqual({ ok: true, timestamp });
		expect(await verifier.verify({ headers: headersFor(first), body: BODY })).toEqual({ ok: true, timestamp });
	});

	test("the error codes and validation rules stay narrow", () => {
		expect(() => createWebhookVerifier({ secret: "" })).toThrow(TypeError);
		expect(() => createWebhookVerifier({ secret: SECRET, toleranceSeconds: -1 })).toThrow(RangeError);
		expect(() => createWebhookVerifier({ secret: SECRET, maxCachedNonces: 0 })).toThrow(RangeError);
	});

	test("a rejected key import is reported and the next verify imports again", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now });
		const hex = await signHex(BODY);
		const originalImportKey = crypto.subtle.importKey;
		let imports = 0;
		crypto.subtle.importKey = () => {
			imports += 1;
			if (imports === 1) return Promise.reject(new Error("key store down"));

			// The verifier only ever imports the raw HMAC key above.
			return originalImportKey.call(crypto.subtle, "raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, [
				"sign",
			]);
		};
		try {
			const first = await verifier.verify({ headers: headersFor(hex), body: BODY });

			expect(first.ok).toBe(false);
			if (!first.ok) expect(first.code).toBe("key_unavailable");
			expect(await verifier.verify({ headers: headersFor(hex), body: BODY })).toEqual({ ok: true, timestamp });
			expect(imports).toBe(2);
		} finally {
			crypto.subtle.importKey = originalImportKey;
		}
	});

	test("zero tolerance and zero skew accept only the current second", async () => {
		const verifier = createWebhookVerifier({ secret: SECRET, now, toleranceSeconds: 0, maxSkewSeconds: 0 });
		const hex = await signHex(BODY);

		expect(await verifier.verify({ headers: headersFor(hex), body: BODY })).toEqual({ ok: true, timestamp });
		const stale = await verifier.verify({ headers: headersFor(await signHex(BODY, timestamp - 1), timestamp - 1), body: BODY });
		const future = await verifier.verify({ headers: headersFor(await signHex(BODY, timestamp + 1), timestamp + 1), body: BODY });

		expect(stale.ok).toBe(false);
		if (!stale.ok) expect(stale.code).toBe("stale_timestamp");
		expect(future.ok).toBe(false);
		if (!future.ok) expect(future.code).toBe("future_timestamp");
	});
});
