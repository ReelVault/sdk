/**
 * Plugin runtime limits shared by the server and the in-memory test host.
 * The host can only be a faithful stand-in if both read the same numbers.
 */
export const PLUGIN_STORAGE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const PLUGIN_MAX_STORAGE_KEY_LENGTH = 128;
export const PLUGIN_MAX_STORAGE_VALUE_BYTES = 64 * 1024;
export const PLUGIN_MAX_STORAGE_KEYS = 10_000;

export const PLUGIN_MAX_BLOB_BYTES = 20 * 1024 * 1024;
export const PLUGIN_MAX_BLOB_TOTAL_BYTES = 100 * 1024 * 1024;
export const PLUGIN_MAX_BLOB_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const PLUGIN_MAX_CONTENT_TYPE_LENGTH = 255;

export const PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES: readonly string[] = [
	"text/vtt",
	"text/plain",
	"application/json",
	"image/webp",
	"image/png",
	"image/jpeg",
];
export const PLUGIN_MAX_ARTIFACT_BYTES = 100 * 1024 * 1024;
export const PLUGIN_MAX_ARTIFACT_TOTAL_BYTES = 512 * 1024 * 1024;

export const PLUGIN_HOOK_TIMEOUT_MS = 5_000;
export const PLUGIN_ACCESS_POLICY_TIMEOUT_MS = 1_000;
export const PLUGIN_EVENT_HANDLER_TIMEOUT_MS = 5_000;
export const PLUGIN_EVENT_CONCURRENCY = 8;
