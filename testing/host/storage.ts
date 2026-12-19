import {
	PLUGIN_MAX_BLOB_BYTES as MAX_BLOB_BYTES,
	PLUGIN_MAX_BLOB_RETENTION_MS as MAX_BLOB_RETENTION_MS,
	PLUGIN_MAX_BLOB_TOTAL_BYTES as MAX_BLOB_TOTAL_BYTES,
	PLUGIN_MAX_CONTENT_TYPE_LENGTH as MAX_CONTENT_TYPE_LENGTH,
	PLUGIN_MAX_STORAGE_KEY_LENGTH as MAX_STORAGE_KEY_LENGTH,
	PLUGIN_MAX_STORAGE_KEYS as MAX_STORAGE_KEYS,
	PLUGIN_MAX_STORAGE_VALUE_BYTES as MAX_STORAGE_VALUE_BYTES,
	PLUGIN_STORAGE_KEY_PATTERN as STORAGE_KEY_PATTERN,
} from "../../common/plugin-runtime-limits";
import type { PluginBlob, PluginBlobMetadata, PluginBlobWriteOptions } from "../../plugin/storage";
import { fail, PluginTestHostError } from "../errors";
import { toError } from "../helpers";

/** One blob held by the in-memory host, with the metadata the plugin may read. */
export interface StoredBlob {
	metadata: PluginBlobMetadata;
	content: Uint8Array;
}

export function assertStorageKey(key: string): void {
	if (!STORAGE_KEY_PATTERN.test(key) || key.length > MAX_STORAGE_KEY_LENGTH) {
		fail("validation", "plugin.storage.invalid_key", "Storage keys may contain letters, digits, dot, underscore and dash (max 128)");
	}
}

export function readStoredValue(values: Map<string, string>, key: string): unknown {
	const serialized = values.get(key);
	if (serialized === undefined) return undefined;

	try {
		const parsed: unknown = JSON.parse(serialized);
		return parsed;
	} catch (cause) {
		throw new PluginTestHostError("internal", "plugin.storage_corrupt", `Stored value for "${key}" is corrupt`, toError(cause));
	}
}

/** The combined storage budget a write is checked against: the other store's contents plus the host clock. */
export interface StorageQuotaContext {
	values: Map<string, string>;
	blobs: Map<string, StoredBlob>;
	maxBytes: number | undefined;
	now: () => number;
}

function serializedBytes(serialized: string | undefined): number {
	return serialized === undefined ? 0 : new TextEncoder().encode(serialized).byteLength;
}

/** Bytes of live blobs only: an expired blob leaves the production total when its expiry passes. */
function liveBlobBytes(blobs: ReadonlyMap<string, StoredBlob>, now: () => number): number {
	const at = now();
	let total = 0;
	for (const stored of blobs.values()) {
		if (new Date(stored.metadata.expiresAt).getTime() > at) total += stored.content.byteLength;
	}

	return total;
}

function assertWithinStorageQuota(context: StorageQuotaContext | undefined, replacingBytes: number, additionalBytes: number): void {
	if (context?.maxBytes === undefined) return;

	let storedBytes = 0;
	for (const serialized of context.values.values()) storedBytes += serializedBytes(serialized);
	const total = storedBytes - replacingBytes + liveBlobBytes(context.blobs, context.now) + additionalBytes;
	if (total > context.maxBytes) {
		fail("validation", "plugin.storage_quota_exceeded", `Plugin storage must not exceed ${context.maxBytes} bytes`, {
			maxBytes: context.maxBytes,
		});
	}
}

export function setStoredValue(values: Map<string, string>, key: string, value: unknown, quotaContext?: StorageQuotaContext): void {
	assertStorageKey(key);
	// Contract limit; the production server still caps only `list` (follow-up).
	if (!values.has(key) && values.size >= MAX_STORAGE_KEYS) {
		fail("validation", "plugin.storage_quota_exceeded", `Plugin storage must not exceed ${MAX_STORAGE_KEYS} keys`, {
			maxKeys: MAX_STORAGE_KEYS,
		});
	}
	let serialized: string | undefined;
	try {
		serialized = JSON.stringify(value) as string | undefined;
	} catch (cause) {
		fail("validation", "plugin.storage.invalid_value", "Plugin storage value must be JSON-serializable", toError(cause));
	}
	if (serialized === undefined) fail("validation", "plugin.storage.invalid_value", "Plugin storage value must be JSON-serializable");
	const newBytes = serializedBytes(serialized);
	if (newBytes > MAX_STORAGE_VALUE_BYTES) {
		fail("validation", "plugin.storage.value_too_large", `Plugin storage value must not exceed ${MAX_STORAGE_VALUE_BYTES} bytes`);
	}
	assertWithinStorageQuota(quotaContext, serializedBytes(values.get(key)), newBytes);
	values.set(key, serialized);
}

export function purgeExpiredBlobs(blobs: Map<string, StoredBlob>, now: () => number): void {
	const at = new Date(now());
	for (const [key, stored] of blobs) {
		if (new Date(stored.metadata.expiresAt) <= at) blobs.delete(key);
	}
}

/**
 * The live blob under `key` as a snapshot: the bytes are copied into a fresh
 * `Blob`, so a later `putBlob`/`deleteBlob` cannot change what a reader
 * already holds. Deliberate deviation from production, whose lazy file blob
 * races a concurrent replace or delete — tests that pin that race must
 * exercise production, not this host.
 */
export function readLiveBlob(blobs: Map<string, StoredBlob>, key: string, now: () => number): PluginBlob | undefined {
	const stored = blobs.get(key);
	if (!stored || new Date(stored.metadata.expiresAt) <= new Date(now())) {
		blobs.delete(key);

		return undefined;
	}

	const content = new Uint8Array(stored.content.byteLength);
	content.set(stored.content);

	return { ...stored.metadata, content: new Blob([content], { type: stored.metadata.contentType }) };
}

export async function putBlob(
	blobs: Map<string, StoredBlob>,
	key: string,
	content: Blob | Uint8Array,
	options: PluginBlobWriteOptions,
	now: () => number,
	quotaContext?: StorageQuotaContext,
): Promise<PluginBlobMetadata> {
	assertStorageKey(key);
	// The size gate runs before any buffering: an oversized blob is refused
	// without reading its content into memory first.
	const size = content instanceof Blob ? content.size : content.byteLength;
	if (size > MAX_BLOB_BYTES) fail("validation", "plugin.blob.too_large", `Plugin blob must not exceed ${MAX_BLOB_BYTES} bytes`);
	const bytes = content instanceof Blob ? new Uint8Array(await content.arrayBuffer()) : new Uint8Array(content);
	if (!options.contentType.trim() || options.contentType.length > MAX_CONTENT_TYPE_LENGTH) {
		fail("validation", "plugin.blob.invalid_content_type", "Plugin blob needs a non-blank content type");
	}
	if (!Number.isInteger(options.expiresInMs) || options.expiresInMs <= 0 || options.expiresInMs > MAX_BLOB_RETENTION_MS) {
		fail("validation", "plugin.blob.invalid_retention", `Plugin blob retention must be between 1 and ${MAX_BLOB_RETENTION_MS} ms`);
	}
	purgeExpiredBlobs(blobs, now);
	const replaced = blobs.get(key)?.content.byteLength ?? 0;
	const used = [...blobs.values()].reduce((total, blob) => total + blob.content.byteLength, 0) - replaced;
	if (used + bytes.byteLength > MAX_BLOB_TOTAL_BYTES) {
		fail("validation", "plugin.blobs_quota_exceeded", "Plugin blob storage quota exceeded");
	}
	assertWithinStorageQuota(quotaContext, replaced, bytes.byteLength);
	const createdAt = new Date(now());
	const metadata: PluginBlobMetadata = {
		key,
		contentType: options.contentType,
		size: bytes.byteLength,
		createdAt: createdAt.toISOString(),
		expiresAt: new Date(createdAt.getTime() + options.expiresInMs).toISOString(),
	};
	blobs.set(key, { metadata, content: bytes });

	// A copy, so a caller mutating the result cannot rewrite the stored blob's metadata.
	return { ...metadata };
}
