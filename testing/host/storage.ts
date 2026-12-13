import {
	PLUGIN_MAX_BLOB_BYTES as MAX_BLOB_BYTES,
	PLUGIN_MAX_BLOB_RETENTION_MS as MAX_BLOB_RETENTION_MS,
	PLUGIN_MAX_BLOB_TOTAL_BYTES as MAX_BLOB_TOTAL_BYTES,
	PLUGIN_MAX_CONTENT_TYPE_LENGTH as MAX_CONTENT_TYPE_LENGTH,
	PLUGIN_MAX_STORAGE_KEY_LENGTH as MAX_STORAGE_KEY_LENGTH,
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

export function setStoredValue(values: Map<string, string>, key: string, value: unknown): void {
	assertStorageKey(key);
	let serialized: string | undefined;
	try {
		serialized = JSON.stringify(value) as string | undefined;
	} catch (cause) {
		fail("validation", "plugin.storage.invalid_value", "Plugin storage value must be JSON-serializable", toError(cause));
	}
	if (serialized === undefined) fail("validation", "plugin.storage.invalid_value", "Plugin storage value must be JSON-serializable");
	if (new TextEncoder().encode(serialized).byteLength > MAX_STORAGE_VALUE_BYTES) {
		fail("validation", "plugin.storage.value_too_large", `Plugin storage value must not exceed ${MAX_STORAGE_VALUE_BYTES} bytes`);
	}
	values.set(key, serialized);
}

export function purgeExpiredBlobs(blobs: Map<string, StoredBlob>): void {
	const now = new Date();
	for (const [key, stored] of blobs) {
		if (new Date(stored.metadata.expiresAt) <= now) blobs.delete(key);
	}
}

export function readLiveBlob(blobs: Map<string, StoredBlob>, key: string): PluginBlob | undefined {
	const stored = blobs.get(key);
	if (!stored || new Date(stored.metadata.expiresAt) <= new Date()) {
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
): Promise<PluginBlobMetadata> {
	assertStorageKey(key);
	const bytes = content instanceof Blob ? new Uint8Array(await content.arrayBuffer()) : new Uint8Array(content);
	if (bytes.byteLength > MAX_BLOB_BYTES) fail("validation", "plugin.blob.too_large", `Plugin blob must not exceed ${MAX_BLOB_BYTES} bytes`);
	if (!options.contentType.trim() || options.contentType.length > MAX_CONTENT_TYPE_LENGTH) {
		fail("validation", "plugin.blob.invalid_content_type", "Plugin blob needs a non-blank content type");
	}
	if (!Number.isInteger(options.expiresInMs) || options.expiresInMs <= 0 || options.expiresInMs > MAX_BLOB_RETENTION_MS) {
		fail("validation", "plugin.blob.invalid_retention", `Plugin blob retention must be between 1 and ${MAX_BLOB_RETENTION_MS} ms`);
	}
	purgeExpiredBlobs(blobs);
	const replaced = blobs.get(key)?.content.byteLength ?? 0;
	const used = [...blobs.values()].reduce((total, blob) => total + blob.content.byteLength, 0) - replaced;
	if (used + bytes.byteLength > MAX_BLOB_TOTAL_BYTES) {
		fail("validation", "plugin.blobs_quota_exceeded", "Plugin blob storage quota exceeded");
	}
	const createdAt = new Date();
	const metadata: PluginBlobMetadata = {
		key,
		contentType: options.contentType,
		size: bytes.byteLength,
		createdAt: createdAt.toISOString(),
		expiresAt: new Date(createdAt.getTime() + options.expiresInMs).toISOString(),
	};
	blobs.set(key, { metadata, content: bytes });

	return metadata;
}
