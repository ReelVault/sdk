import type { PluginHttpResponse } from "../plugin/http";
import type { PluginMediaWrite, PluginMetadataWrite } from "../plugin/types";
import type { PluginCapabilityName } from "../plugin/vocabulary";
import { fail, PluginTestHostError } from "./errors";

/** The mock acts as one plugin; production stamps that id on everything it writes. */
export const TEST_PLUGIN_ID = "test-plugin";

/** A declared write capability is visible but cannot be faked safely in memory. */
export function unsupported(capability: PluginCapabilityName): never {
	return fail("internal", "plugin.test_host_unsupported", `The in-memory test host does not implement ${capability}`, { capability });
}

export function unsupportedMediaWrite(): PluginMediaWrite {
	return {
		move: () => asPromise(() => unsupported("mediaWrite")),
		rename: () => asPromise(() => unsupported("mediaWrite")),
		delete: () => asPromise(() => unsupported("mediaWrite")),
	};
}

export function unsupportedMetadataWrite(): PluginMetadataWrite {
	return {
		update: () => asPromise(() => unsupported("metadataWrite")),
		setUserRating: () => asPromise(() => unsupported("metadataWrite")),
		setTags: () => asPromise(() => unsupported("metadataWrite")),
		setWatched: () => asPromise(() => unsupported("metadataWrite")),
	};
}

export function timeoutFromConfig(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export async function withTimeout<T>(work: () => T | Promise<T>, timeoutMs: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const deadline = new Promise<never>((_resolve, reject) => {
		timer = setTimeout(() => reject(new PluginTestHostError("internal", "plugin.timeout", `Timed out after ${timeoutMs}ms`)), timeoutMs);
	});

	try {
		const running = (async (): Promise<T> => work())();
		return await Promise.race([running, deadline]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}

/** Core publishers fire events without waiting for plugin handlers, as in production. */
export function detach(promise: Promise<unknown>): void {
	promise.catch(() => {
		// emit isolates handler failures, so there is nothing to handle here.
	});
}

/** Turns a synchronous validation failure into the rejection the host interface promises. */
export function asPromise<T>(work: () => T): Promise<T> {
	try {
		return Promise.resolve(work());
	} catch (error) {
		return Promise.reject(error);
	}
}

export function deepFreeze<T>(value: T): T {
	if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
		Object.freeze(value);
		for (const child of Object.values(value)) deepFreeze(child);
	}

	return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isPluginHttpResponse(value: unknown): value is PluginHttpResponse {
	if (!isRecord(value)) return false;
	const status = value.status;
	if (status !== undefined && (typeof status !== "number" || !Number.isInteger(status) || status < 100 || status > 599)) {
		return false;
	}
	const headers = value.headers;
	if (headers !== undefined) {
		if (!isRecord(headers)) return false;
		if (!Object.values(headers).every((entry) => typeof entry === "string")) return false;
	}

	return value.stream === undefined || isPluginHttpStream(value.stream);
}

function isPluginHttpStream(value: unknown): boolean {
	if (value instanceof ReadableStream) return true;

	return typeof value === "object" && value !== null && Symbol.asyncIterator in value && typeof value[Symbol.asyncIterator] === "function";
}

/** Bounded, fail-isolated fan-out — the real bus never lets one handler break the others. */
export async function mapConcurrent<T, TResult>(
	items: readonly T[],
	concurrency: number,
	work: (item: T) => Promise<TResult>,
): Promise<TResult[]> {
	const results: TResult[] = [];
	let next = 0;
	const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
		while (next < items.length) {
			const index = next++;
			const item = items[index];
			if (item === undefined) continue;
			results[index] = await work(item);
		}
	});

	await Promise.all(workers);

	return results;
}

export function toError(value: unknown): Error {
	return value instanceof Error ? value : new Error(String(value));
}
