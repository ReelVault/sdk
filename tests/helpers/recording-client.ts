import type { Fetcher } from "../../client/core/types";
import { ReelVaultClient } from "../../client/index";

/** Shared recording fetcher for client request-contract tests. */
export const ORIGIN = "http://reelvault.test";
export const BASE_URL = `${ORIGIN}/v1`;

export interface SentRequest {
	method: string;
	url: string;
	body: unknown;
}

function recordedBody(body: BodyInit | null | undefined): unknown {
	if (typeof body === "string") return JSON.parse(body);
	if (body instanceof FormData) return body;

	return undefined;
}

/** Answers every request with `response`; FormData is kept intact for upload assertions. */
export function recordingClient(response?: unknown): { client: ReelVaultClient; sent: SentRequest[] } {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({ method: options.method ?? "GET", url, body: recordedBody(options.body) });

		return Promise.resolve(Response.json(response ?? { ok: true }));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}

/** Answers every request with raw bytes and the given content type. */
export function binaryClient(
	bytes: Uint8Array<ArrayBuffer>,
	contentType = "application/zip",
): { client: ReelVaultClient; sent: SentRequest[] } {
	const sent: SentRequest[] = [];
	const fetcher: Fetcher = (url, options) => {
		sent.push({ method: options.method ?? "GET", url, body: options.body ?? undefined });

		return Promise.resolve(new Response(bytes, { headers: { "content-type": contentType } }));
	};

	return { client: new ReelVaultClient({ baseUrl: ORIGIN, fetcher }), sent };
}
