import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

import {
	PLUGIN_ACCESS_POLICY_TIMEOUT_MS,
	PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES,
	PLUGIN_EVENT_CONCURRENCY,
	PLUGIN_EVENT_HANDLER_TIMEOUT_MS,
	PLUGIN_FFMPEG_MAX_FRAME_DIMENSION,
	PLUGIN_FFMPEG_MAX_SPRITE_FRAMES,
	PLUGIN_FFMPEG_MAX_SPRITE_HEIGHT,
	PLUGIN_FFMPEG_MAX_SPRITE_PIXELS,
	PLUGIN_FFMPEG_MAX_SPRITE_WIDTH,
	PLUGIN_FFMPEG_MIN_FRAME_DIMENSION,
	PLUGIN_HOOK_TIMEOUT_MS,
	PLUGIN_MANIFEST_API_VERSION_RECORDS,
	PLUGIN_MANIFEST_API_VERSIONS,
	PLUGIN_MAX_ARTIFACT_BYTES,
	PLUGIN_MAX_ARTIFACT_TOTAL_BYTES,
	PLUGIN_MAX_BLOB_BYTES,
	PLUGIN_MAX_BLOB_RETENTION_MS,
	PLUGIN_MAX_BLOB_TOTAL_BYTES,
	PLUGIN_MAX_CONTENT_TYPE_LENGTH,
	PLUGIN_MAX_STORAGE_KEY_LENGTH,
	PLUGIN_MAX_STORAGE_KEYS,
	PLUGIN_MAX_STORAGE_VALUE_BYTES,
	PLUGIN_STORAGE_KEY_PATTERN,
} from "../common/plugin-runtime-limits";
import { PLUGIN_EVENT_NAMES } from "../plugin/events";
import type { PluginOperationId } from "../plugin/operations";
import { PLUGIN_OPERATION_CAPABILITIES, PLUGIN_OPERATION_PHASES } from "../plugin/operations";
import { PLUGIN_UI_PROTOCOL_VERSION, PLUGIN_UI_PROTOCOL_VERSION_RECORD } from "../plugin/ui-host";
import {
	PLUGIN_CAPABILITIES,
	PLUGIN_CSP_DIRECTIVES,
	PLUGIN_DECORATION_ANCHORS,
	PLUGIN_DECORATION_PLACEMENTS,
	PLUGIN_DIALOG_SIZES,
	PLUGIN_PROVIDER_KIND_RECORDS,
	PLUGIN_PROVIDER_KINDS,
	PLUGIN_SCHEMA_ACTION_TYPES,
	PLUGIN_SCHEMA_CONDITION_OPS,
	PLUGIN_SCHEMA_FIELD_INPUTS,
	PLUGIN_SCHEMA_NODE_TYPES,
	PLUGIN_SLOT_NAMES,
	PLUGIN_TAB_HOST_NAMES,
} from "../plugin/vocabulary";
import { formatContractJson } from "./lib/format-contract-json";

const operations = Object.keys(PLUGIN_OPERATION_CAPABILITIES)
	.filter((id): id is PluginOperationId => id in PLUGIN_OPERATION_CAPABILITIES)
	.map((id) => ({
		id,
		capability: PLUGIN_OPERATION_CAPABILITIES[id],
		phases: [...PLUGIN_OPERATION_PHASES[id]],
	}));

/** Deliberately no timestamp and no sdkVersion: the generated file must be byte-for-byte stable across version bumps — the package carries the version. */
const contract = {
	manifestApiVersions: [...PLUGIN_MANIFEST_API_VERSIONS],
	manifestApiVersionRecords: PLUGIN_MANIFEST_API_VERSION_RECORDS.map((record) => ({ ...record })),
	providerKinds: [...PLUGIN_PROVIDER_KINDS],
	providerKindRecords: PLUGIN_PROVIDER_KIND_RECORDS.map((record) => ({ ...record })),
	uiProtocolVersion: PLUGIN_UI_PROTOCOL_VERSION,
	uiProtocolVersionRecord: { ...PLUGIN_UI_PROTOCOL_VERSION_RECORD },
	capabilities: [...PLUGIN_CAPABILITIES],
	operations,
	events: [...PLUGIN_EVENT_NAMES],
	slots: [...PLUGIN_SLOT_NAMES],
	tabHosts: [...PLUGIN_TAB_HOST_NAMES],
	decorationAnchors: [...PLUGIN_DECORATION_ANCHORS],
	decorationPlacements: [...PLUGIN_DECORATION_PLACEMENTS],
	dialogSizes: [...PLUGIN_DIALOG_SIZES],
	cspDirectives: [...PLUGIN_CSP_DIRECTIVES],
	schemaNodeTypes: [...PLUGIN_SCHEMA_NODE_TYPES],
	schemaFieldInputs: [...PLUGIN_SCHEMA_FIELD_INPUTS],
	schemaConditionOps: [...PLUGIN_SCHEMA_CONDITION_OPS],
	schemaActionTypes: [...PLUGIN_SCHEMA_ACTION_TYPES],
	limits: {
		storageKeyPattern: PLUGIN_STORAGE_KEY_PATTERN.source,
		maxStorageKeyLength: PLUGIN_MAX_STORAGE_KEY_LENGTH,
		maxStorageValueBytes: PLUGIN_MAX_STORAGE_VALUE_BYTES,
		maxStorageKeys: PLUGIN_MAX_STORAGE_KEYS,
		maxBlobBytes: PLUGIN_MAX_BLOB_BYTES,
		maxBlobTotalBytes: PLUGIN_MAX_BLOB_TOTAL_BYTES,
		maxBlobRetentionMs: PLUGIN_MAX_BLOB_RETENTION_MS,
		maxContentTypeLength: PLUGIN_MAX_CONTENT_TYPE_LENGTH,
		allowedArtifactContentTypes: [...PLUGIN_ALLOWED_ARTIFACT_CONTENT_TYPES],
		maxArtifactBytes: PLUGIN_MAX_ARTIFACT_BYTES,
		maxArtifactTotalBytes: PLUGIN_MAX_ARTIFACT_TOTAL_BYTES,
		ffmpegMinFrameDimension: PLUGIN_FFMPEG_MIN_FRAME_DIMENSION,
		ffmpegMaxFrameDimension: PLUGIN_FFMPEG_MAX_FRAME_DIMENSION,
		ffmpegMaxSpriteFrames: PLUGIN_FFMPEG_MAX_SPRITE_FRAMES,
		ffmpegMaxSpriteWidth: PLUGIN_FFMPEG_MAX_SPRITE_WIDTH,
		ffmpegMaxSpriteHeight: PLUGIN_FFMPEG_MAX_SPRITE_HEIGHT,
		ffmpegMaxSpritePixels: PLUGIN_FFMPEG_MAX_SPRITE_PIXELS,
		hookTimeoutMs: PLUGIN_HOOK_TIMEOUT_MS,
		accessPolicyTimeoutMs: PLUGIN_ACCESS_POLICY_TIMEOUT_MS,
		eventHandlerTimeoutMs: PLUGIN_EVENT_HANDLER_TIMEOUT_MS,
		eventConcurrency: PLUGIN_EVENT_CONCURRENCY,
	},
};

const relativeOutputPath = "generated/plugin-contract.json";
const projectRoot = join(import.meta.dir, "..");
const outputPath = join(projectRoot, relativeOutputPath);

const expected = formatContractJson(JSON.stringify(contract));

function firstDifference(actual: string, wanted: string): string {
	const actualLines = actual.split("\n");
	const wantedLines = wanted.split("\n");
	for (let index = 0; index < Math.max(actualLines.length, wantedLines.length); index += 1) {
		if (actualLines[index] !== wantedLines[index]) {
			return `  line ${index + 1}: expected ${JSON.stringify(wantedLines[index] ?? null)}, found ${JSON.stringify(actualLines[index] ?? null)}`;
		}
	}
	return "  contents differ";
}

if (Bun.argv.includes("--check")) {
	const committed = Bun.file(outputPath);
	if (!(await committed.exists())) {
		console.error(`plugin contract is stale: ${relativeOutputPath} is missing (run bun run generate:contract)`);
		process.exit(1);
	}
	const actual = await committed.text();
	if (actual !== expected) {
		console.error(`plugin contract is stale: ${relativeOutputPath}\n${firstDifference(actual, expected)}`);
		process.exit(1);
	}
	process.stdout.write(`plugin contract is up to date: ${relativeOutputPath}\n`);
} else {
	await mkdir(dirname(outputPath), { recursive: true });
	await Bun.write(outputPath, expected);
	process.stdout.write(`wrote ${relativeOutputPath}\n`);
}
