import { describe, expect, test } from "bun:test";

import { Type as t } from "@sinclair/typebox";

import { createPluginManifestTestHost, createPluginTestHost, PluginTestHostError, readRouteStream } from ".";
import type { MediaMarker } from "../common";
import {
	PLUGIN_CAPABILITIES,
	PLUGIN_MAX_BLOB_BYTES,
	PLUGIN_MAX_JOB_TIMEOUT_MS,
	PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE,
	PLUGIN_MAX_STORAGE_KEYS,
	PLUGIN_MEDIA_DEFAULT_LIMIT,
	PLUGIN_MEDIA_MAX_LIMIT,
	PLUGIN_METADATA_DEFAULT_LIMIT,
	PLUGIN_METADATA_MAX_LIMIT,
	PLUGIN_RESERVED_NOTIFICATION_PREFIXES,
	PLUGIN_RESERVED_NOTIFICATION_TYPES,
} from "../common/plugin-runtime-limits";
import type { PluginAuthProvider } from "../plugin/auth-providers";
import { type ArtifactCreationCandidate, rejectPluginHook } from "../plugin/hooks";
import { ok, PLUGIN_HTTP_METHODS, type PluginHttpResponse, type PluginHttpRoute, route, sse } from "../plugin/http";
import type { PluginJobContext, PluginJobDefinition, PluginScheduledTaskDefinition } from "../plugin/jobs";
import type { FrameExtractionRequest, SpriteExtractionRequest } from "../plugin/media-analysis";
import { rejectPluginOperation } from "../plugin/operations";
import type { MetadataProvider, MetadataProviderContext, ProviderImageResult } from "../plugin/providers";
import { PluginServiceError } from "../plugin/services";
import type { SubtitleProvider, SubtitleProviderContext } from "../plugin/subtitle-providers";
import { type OperationHandlerTables, registerOperationHandler, runOperation } from "./host/operations";
import type { PluginOperationRegistration, PluginTestHostPlaybackOptions } from "./types";

const candidate: ArtifactCreationCandidate = { mediaFileId: "mf-1", kind: "chapters", contentType: "application/json", size: 8 };

/** The production logger's duration shape (`m:ss.mmm`). */
const DURATION_PATTERN = /^\d+:\d{2}\.\d{3}$/;

class TestJobError extends Error {
	readonly code = "job.broken";
}

function fakeProvider(overrides: Partial<MetadataProvider> = {}): MetadataProvider {
	return {
		id: "fake",
		name: "Fake",
		version: "1",
		initialize: () => undefined,
		search: async () => [{ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }],
		getDetails: async () => ({ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }),
		getSeasonDetails: async () => ({ externalId: "ext-1", seasonNumber: 1 }),
		getEpisodeDetails: async () => null,
		...overrides,
	};
}

function fakeSubtitleProvider(overrides: Partial<SubtitleProvider> = {}): SubtitleProvider {
	return {
		id: "subs-fake",
		name: "Subs Fake",
		version: "1",
		initialize: () => undefined,
		search: async () => [],
		download: async () => null,
		...overrides,
	};
}

function hostWithMediaFile() {
	const host = createPluginTestHost();
	host.setMediaFile({ id: "mf-1", metadataId: "md-1", fileName: "movie.mkv", available: true });

	return host;
}

function manualMarker(): MediaMarker {
	return {
		id: "manual-1",
		mediaFileId: "mf-1",
		type: "intro",
		startSeconds: 0,
		endSeconds: 5,
		label: null,
		source: "manual",
		pluginId: null,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
	};
}

/** A blob whose content read waits for `release`, holding a put in flight while another operation starts. */
function gatedBlob(content = "payload"): { blob: Blob; release: () => void } {
	const blob = new Blob([content]);
	const read = blob.arrayBuffer.bind(blob);
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	blob.arrayBuffer = async () => {
		await gate;

		return await read();
	};

	return { blob, release };
}

/**
 * Method names one host namespace exposes: own function properties for plain
 * objects, prototype methods for a class-instance namespace (`services`),
 * mirroring how the plugin checker enumerates the host surface.
 */
function namespaceMethodNames(value: object): string[] {
	const prototype: unknown = Object.getPrototypeOf(value);
	const owner: object = typeof prototype === "object" && prototype !== null && prototype !== Object.prototype ? prototype : value;
	const names: string[] = [];
	for (const key of Reflect.ownKeys(owner)) {
		if (typeof key !== "string" || key === "constructor") continue;
		if (typeof Reflect.get(owner, key) === "function") names.push(key);
	}

	return names.toSorted();
}

/** Whether reflection could mistake a value for a host namespace. */
function isNamespaceCandidate(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Map) && !(value instanceof Set);
}

describe("testing host matches the production contract", () => {
	test("PluginTestHostError serializes its message and cause for structured loggers, like the client errors", () => {
		const error = new PluginTestHostError("internal", "plugin.timeout", "timed out", new Error("root cause"), { timeoutMs: 5 });

		expect(error.toJSON()).toEqual({
			name: "PluginTestHostError",
			message: "timed out",
			category: "internal",
			code: "plugin.timeout",
			params: { timeoutMs: 5 },
			cause: { name: "Error", message: "root cause" },
		});
		expect(JSON.stringify(error)).toContain('"message":"timed out"');
		expect(JSON.stringify(error)).toContain('"message":"root cause"');

		const nested = new PluginTestHostError(
			"validation",
			"plugin.route_request_invalid",
			"bad request",
			new PluginTestHostError("internal", "plugin.timeout", "timed out"),
		);
		expect(nested.toJSON().cause).toMatchObject({ name: "PluginTestHostError", message: "timed out", code: "plugin.timeout" });
		expect(JSON.stringify(nested)).toContain('"code":"plugin.timeout"');

		const serviceCause = new PluginServiceError("plugin.service_missing", "missing svc", { id: "svc" });
		const wrapped = new PluginTestHostError("internal", "plugin.timeout", "timed out", serviceCause);
		expect(wrapped.toJSON().cause).toEqual({
			name: "PluginServiceError",
			message: "missing svc",
			code: "plugin.service_missing",
			category: "not_found",
			params: { id: "svc" },
		});
		expect(JSON.stringify(wrapped)).toContain('"code":"plugin.service_missing"');
	});

	test("PluginTestHostError with a cyclic cause serializes the looping link as a leaf", () => {
		const selfCaused = new PluginTestHostError("internal", "plugin.timeout", "timed out");
		selfCaused.cause = selfCaused;
		expect(selfCaused.toJSON().cause).toEqual({ name: "PluginTestHostError", message: "timed out" });
		expect(() => JSON.stringify(selfCaused)).not.toThrow();

		const first = new PluginTestHostError("internal", "plugin.timeout", "first");
		const second = new PluginTestHostError("validation", "plugin.route_request_invalid", "second", first);
		first.cause = second;
		expect(first.toJSON().cause).toEqual({ name: "PluginTestHostError", message: "second" });
		expect(second.toJSON().cause).toEqual({ name: "PluginTestHostError", message: "first" });
		expect(() => JSON.stringify(first)).not.toThrow();
		expect(() => JSON.stringify(second)).not.toThrow();
	});

	test("PluginTestHostError with a cause whose toJSON throws serializes the cause as a leaf", () => {
		class Throwy extends Error {
			constructor() {
				super("throwy boom");
				this.name = "Throwy";
			}

			toJSON(): Record<string, unknown> {
				throw new RangeError("toJSON boom");
			}
		}

		const error = new PluginTestHostError("internal", "plugin.timeout", "timed out", new Throwy());
		expect(error.toJSON().cause).toEqual({ name: "Throwy", message: "throwy boom" });
		expect(error.toJSON()).toMatchObject({ name: "PluginTestHostError", code: "plugin.timeout" });
		expect(() => JSON.stringify(error)).not.toThrow();
	});

	test("a cause whose nested foreign toJSON is stateful is materialized once, so serializing the returned cause cannot throw later", () => {
		let calls = 0;
		const nested = {
			toJSON(): Record<string, unknown> {
				calls += 1;
				if (calls > 1) throw new RangeError("second call");
				return { stage: "ok" };
			},
		};
		class StatefulCause extends Error {
			constructor() {
				super("stateful boom");
				this.name = "StatefulCause";
			}

			toJSON(): Record<string, unknown> {
				return { name: this.name, message: this.message, nested };
			}
		}

		const error = new PluginTestHostError("internal", "plugin.timeout", "timed out", new StatefulCause());
		const serialized = error.toJSON();
		expect(serialized.cause).toEqual({ name: "StatefulCause", message: "stateful boom", nested: { stage: "ok" } });
		expect(() => JSON.stringify(serialized)).not.toThrow();
		expect(calls).toBe(1);
		expect(() => JSON.stringify(error)).not.toThrow();
	});

	test("a throwing cause getter does not break PluginTestHostError.toJSON", () => {
		const error = new PluginTestHostError("internal", "plugin.timeout", "timed out");
		Object.defineProperty(error, "cause", {
			configurable: true,
			get() {
				throw new Error("cause getter boom");
			},
		});

		expect(() => error.toJSON()).not.toThrow();
		expect(error.toJSON().cause).toBeUndefined();
		expect(error.toJSON()).toMatchObject({ name: "PluginTestHostError", code: "plugin.timeout" });
		expect(() => JSON.stringify(error)).not.toThrow();
	});

	test("PluginTestHostError copies its params so mutations and unserializable values cannot break toJSON", () => {
		const params: Record<string, string | number> = { timeoutMs: 5 };
		const error = new PluginTestHostError("internal", "plugin.timeout", "timed out", undefined, params);
		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;
		(params as Record<string, unknown>).timeoutMs = 10;
		(params as Record<string, unknown>).loop = cyclic;

		expect(error.toJSON().params).toEqual({ timeoutMs: 5 });
		expect(() => JSON.stringify(error)).not.toThrow();

		const tricky = new PluginTestHostError("internal", "plugin.timeout", "timed out", undefined, {
			timeoutMs: 10n as unknown as number,
			loop: cyclic as unknown as number,
		});
		expect(() => JSON.stringify(tricky)).not.toThrow();
		expect(tricky.toJSON().params).toEqual({ timeoutMs: "10" });
	});

	test("a params key named __proto__ survives the copy as an ordinary entry", () => {
		const params = JSON.parse('{"__proto__":"polluted","timeoutMs":5}') as Record<string, string | number>;
		const error = new PluginTestHostError("internal", "plugin.timeout", "timed out", undefined, params);
		const copied = error.toJSON().params as Record<string, string | number>;

		expect(Object.hasOwn(copied, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(copied, "__proto__")?.value).toBe("polluted");
		expect(copied.timeoutMs).toBe(5);
		expect(JSON.stringify(copied)).toBe('{"__proto__":"polluted","timeoutMs":5}');
	});

	test("the host exposes its api version and declared capabilities", () => {
		const declared = createPluginTestHost({ declaredCapabilities: ["storage", "mediaWrite"], apiVersion: 1 });
		expect(declared.apiVersion).toBe(1);
		expect(declared.capabilities).toEqual(["storage", "mediaWrite"]);

		const permissive = createPluginTestHost();
		// No manifest and no explicit version: an omitted manifest `apiVersion`
		// resolves to the first version, as on the server host.
		expect(permissive.apiVersion).toBe(1);
		expect(permissive.capabilities).toContain("mediaWrite");
	});

	test("apiVersion and capabilities are fixed at construction and never reflect grants", () => {
		const host = createPluginTestHost({
			manifest: { apiVersion: 2, capabilities: ["storage"] },
			capabilities: { granted: ["markers"] },
		});

		// capabilities is the supported feature set (declared), never the grant.
		expect(host.apiVersion).toBe(2);
		expect(host.capabilities).toEqual(["storage"]);
		expect(host.hasCapability("markers")).toBe(false);

		// A later assignment would desync the report from the enforced state.
		expect(Reflect.set(host, "apiVersion", 1)).toBe(false);
		expect(Reflect.set(host, "capabilities", ["markers"])).toBe(false);
		expect(host.apiVersion).toBe(2);
		expect(host.capabilities).toEqual(["storage"]);
		expect(Object.isFrozen(host.capabilities)).toBe(true);

		// An explicit empty declaration is a value, not an absence.
		const explicit = createPluginTestHost({ apiVersion: 2, declaredCapabilities: [] });
		expect(explicit.apiVersion).toBe(2);
		expect(explicit.capabilities).toEqual([]);
	});

	test("reflection over the host finds only API namespaces, never internal state", () => {
		const host = createPluginTestHost({ declaredCapabilities: [...PLUGIN_CAPABILITIES] });
		const namespaces: string[] = [];
		for (const key of Reflect.ownKeys(host)) {
			if (typeof key !== "string") continue;
			const value: unknown = Reflect.get(host, key);
			if (!isNamespaceCandidate(value)) continue;
			if (namespaceMethodNames(value).length > 0) namespaces.push(key);
		}

		// Every namespace-like own property belongs to the documented host
		// surface; an internal object with methods (the storage-lock
		// AsyncLocalStorage the plugin checker used to trip over) fails here.
		expect(namespaces.toSorted()).toEqual([
			"access",
			"artifacts",
			"authProviders",
			"events",
			"ffmpeg",
			"history",
			"hooks",
			"http",
			"jobs",
			"logger",
			"markers",
			"media",
			"mediaWrite",
			"metadata",
			"metadataWrite",
			"notificationChannels",
			"notifications",
			"operations",
			"playback",
			"profilePolicies",
			"providers",
			"realtime",
			"routes",
			"services",
			"storage",
			"subtitles",
			"tasks",
		]);
	});

	test("the plugin config is separate from host options and reaches registered providers typed", async () => {
		const host = createPluginTestHost<{ apiKey: string }>({
			config: { apiKey: "secret-1" },
			capabilities: { declared: ["metadataProvider", "subtitleProvider", "storage"] },
		});

		// The generic carries the config shape onto the host…
		const apiKey: string = host.config.apiKey;
		expect(apiKey).toBe("secret-1");
		// …and host options never pollute it.
		expect(host.config).toEqual({ apiKey: "secret-1" });

		let providerContext: MetadataProviderContext | undefined;
		await host.providers.register(
			fakeProvider({
				initialize: (ctx) => {
					providerContext = ctx;
				},
			}),
		);
		expect(providerContext?.config).toEqual({ apiKey: "secret-1" });

		let subtitleContext: SubtitleProviderContext | undefined;
		await host.subtitles.register(
			fakeSubtitleProvider({
				initialize: (ctx) => {
					subtitleContext = ctx;
				},
			}),
		);
		expect(subtitleContext?.config).toEqual({ apiKey: "secret-1" });

		// Without an explicit config the host config stays the empty object providers already saw.
		expect(createPluginTestHost().config).toEqual({});
	});

	test("deprecated flat aliases still work but no longer land in host.config", async () => {
		const host = createPluginTestHost({ config: { token: "t-1" }, declaredCapabilities: ["storage"], hookTimeoutMs: 15 });

		expect(host.config).toEqual({ token: "t-1" });
		await host.storage.set("counter", 1);
		await expect(host.markers.list("mf-1")).rejects.toMatchObject({
			code: "plugin.capability_undeclared",
			params: { capability: "markers" },
		});
	});

	test("canonical nested options win over the flat aliases and the manifest", async () => {
		const host = createPluginTestHost({
			manifest: { capabilities: ["storage"], apiVersion: 1 },
			capabilities: { declared: [] },
			declaredCapabilities: ["storage"],
		});

		expect(host.capabilities).toEqual([]);
		expect(host.apiVersion).toBe(1);
		await expect(host.storage.list()).rejects.toMatchObject({
			code: "plugin.capability_undeclared",
			params: { capability: "storage" },
		});
	});

	test("the manifest factory derives capabilities, api version and storage quota, overridable explicitly", async () => {
		const host = createPluginManifestTestHost(
			{ capabilities: ["storage"], apiVersion: 1, quotas: { storageBytes: 10 } },
			{ config: { apiKey: "k-1" } },
		);

		expect(host.apiVersion).toBe(1);
		expect(host.capabilities).toEqual(["storage"]);
		expect(host.config).toEqual({ apiKey: "k-1" });
		await host.storage.set("a", "12345");
		await expect(host.storage.set("b", "12345")).rejects.toMatchObject({
			category: "validation",
			code: "plugin.storage_quota_exceeded",
			params: { maxBytes: 10 },
		});
		await expect(host.markers.list("mf-1")).rejects.toMatchObject({
			code: "plugin.capability_undeclared",
			params: { capability: "markers" },
		});

		// A partial options.manifest overrides only the keys it sets.
		const merged = createPluginManifestTestHost({ capabilities: ["storage"], apiVersion: 1 }, { manifest: { apiVersion: 2 } });
		expect(merged.apiVersion).toBe(2);
		expect(merged.capabilities).toEqual(["storage"]);

		// Explicit options override the manifest-derived values; the resolved v2
		// version grants nothing by default, so the override grants explicitly.
		const overridden = createPluginManifestTestHost(
			{ capabilities: ["storage"], apiVersion: 1 },
			{ capabilities: { declared: ["markers"], granted: ["markers"] }, apiVersion: 2 },
		);
		expect(overridden.apiVersion).toBe(2);
		expect(overridden.capabilities).toEqual(["markers"]);
		expect(await overridden.markers.list("mf-1")).toEqual([]);
		await expect(overridden.storage.list()).rejects.toMatchObject({ code: "plugin.capability_undeclared" });
	});

	test("a manifest without apiVersion reports version 1 like the server host, an explicit v2 reports 2", async () => {
		const omitted = createPluginManifestTestHost({ capabilities: ["storage"] });
		expect(omitted.apiVersion).toBe(1);
		expect(omitted.capabilities).toEqual(["storage"]);
		// Omitted version is the v1 legacy grant: declared capabilities are usable.
		expect(await omitted.storage.list()).toEqual([]);

		const explicitV2 = createPluginManifestTestHost({ capabilities: ["storage"], apiVersion: 2 });
		expect(explicitV2.apiVersion).toBe(2);
		expect(explicitV2.capabilities).toEqual(["storage"]);
	});

	test("options.manifest derives the same defaults in createPluginTestHost", async () => {
		const host = createPluginTestHost({ manifest: { capabilities: ["storage"], quotas: { storageBytes: 10 } } });

		expect(host.capabilities).toEqual(["storage"]);
		await expect(host.storage.set("big", "12345678901")).rejects.toMatchObject({ code: "plugin.storage_quota_exceeded" });
		// An explicit limit wins over the manifest quota.
		const explicit = createPluginTestHost({ manifest: { quotas: { storageBytes: 10 } }, limits: { storageQuotaBytes: 100 } });
		await explicit.storage.set("big", "12345678901");
	});

	test("markers are scoped to the plugin and emit media.markers.updated", async () => {
		const host = hostWithMediaFile();
		const events: Array<{ mediaFileId: string; markerCount: number }> = [];
		host.events.on("media.markers.updated", (payload) => {
			events.push({ mediaFileId: payload.mediaFileId, markerCount: payload.markerCount });
		});
		host.setExistingMarkers("mf-1", [manualMarker()]);

		const saved = await host.markers.set("mf-1", [{ type: "intro", startSeconds: 10, endSeconds: 20 }]);
		expect(saved[0]?.pluginId).toBe("test-plugin");
		expect(await host.markers.list("mf-1")).toMatchObject([
			{
				mediaFileId: "mf-1",
				type: "intro",
				startSeconds: 10,
				endSeconds: 20,
				label: null,
				source: "plugin",
				pluginId: "test-plugin",
			},
		]);
		expect(host.getAllMarkers("mf-1")).toHaveLength(2);
		expect(events).toEqual([{ mediaFileId: "mf-1", markerCount: 1 }]);

		await host.markers.clear("mf-1");
		expect(await host.markers.list("mf-1")).toEqual([]);
		expect(host.getAllMarkers("mf-1")).toEqual([manualMarker()]);
		expect(events[1]).toEqual({ mediaFileId: "mf-1", markerCount: 0 });
	});

	test("an unknown media file and an invalid marker range are refused", async () => {
		const host = createPluginTestHost();
		await expect(host.markers.set("missing", [])).rejects.toMatchObject({ code: "media_file.not_found" });

		const known = hostWithMediaFile();
		await expect(known.markers.set("mf-1", [{ type: "intro", startSeconds: 30, endSeconds: 10 }])).rejects.toMatchObject({
			category: "validation",
			code: "plugin.marker_invalid",
		});
	});

	test("markers accept only shared marker types and finite non-negative ordered ranges", async () => {
		const host = hostWithMediaFile();
		host.setExistingMarkers("mf-1", [manualMarker()]);
		const invalidMarkers = [
			{ type: "bogus", startSeconds: 0, endSeconds: 5 },
			{ type: "intro", startSeconds: -1, endSeconds: 5 },
			{ type: "intro", startSeconds: 0, endSeconds: Number.NaN },
			{ type: "intro", startSeconds: Number.POSITIVE_INFINITY, endSeconds: 5 },
			{ type: "intro", startSeconds: 10, endSeconds: 5 },
		];

		for (const marker of invalidMarkers) {
			await expect(host.markers.set("mf-1", [marker] as never)).rejects.toMatchObject({
				category: "validation",
				code: "plugin.marker_invalid",
			});
		}
		await expect(host.markers.set("mf-1", [null] as never)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.marker_invalid",
		});
		expect(host.getAllMarkers("mf-1")).toEqual([manualMarker()]);
	});

	test("a non-string marker type is carried in the error params like the server, objects are not dumped", async () => {
		const host = hostWithMediaFile();

		await expect(host.markers.set("mf-1", [{ type: 7, startSeconds: 0, endSeconds: 1 }] as never)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.marker_invalid",
			params: { plugin: "test-plugin", type: 7 },
		});
		await expect(host.markers.set("mf-1", [{ type: "bogus", startSeconds: 0, endSeconds: 1 }] as never)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.marker_invalid",
			params: { plugin: "test-plugin", type: "bogus" },
		});
		await expect(host.markers.set("mf-1", [{ type: { bogus: true }, startSeconds: 0, endSeconds: 1 }] as never)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.marker_invalid",
			params: { plugin: "test-plugin" },
		});
	});

	test("marker validation runs before the media-file existence check, like the server", async () => {
		const host = createPluginTestHost();

		await expect(host.markers.set("missing", [{ type: "bogus", startSeconds: 0, endSeconds: 1 }] as never)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.marker_invalid",
		});
	});

	test("marker writes stamp the host-owned plugin source and id instead of caller values", async () => {
		const host = hostWithMediaFile();
		const otherMarker = { ...manualMarker(), id: "other-1", source: "plugin" as const, pluginId: "other-plugin" };
		host.setExistingMarkers("mf-1", [manualMarker(), otherMarker]);

		const saved = await host.markers.set("mf-1", [
			{ type: "intro", startSeconds: 1, endSeconds: 2, source: "manual", pluginId: "spoofed" },
		]);

		expect(saved).toMatchObject([{ source: "plugin", pluginId: "test-plugin" }]);
		expect(await host.markers.list("mf-1")).toMatchObject([{ source: "plugin", pluginId: "test-plugin" }]);
		expect(host.getAllMarkers("mf-1")).toHaveLength(3);
		expect(host.getAllMarkers("mf-1").find((marker) => marker.id === "other-1")).toMatchObject({
			source: "plugin",
			pluginId: "other-plugin",
		});
	});

	test("clearing markers on an unknown media file is a server-like no-op that still emits", async () => {
		const host = createPluginTestHost();
		const events: Array<{ mediaFileId: string; markerCount: number }> = [];
		host.events.on("media.markers.updated", (payload) => {
			events.push({ mediaFileId: payload.mediaFileId, markerCount: payload.markerCount });
		});

		await expect(host.markers.clear("missing")).resolves.toBeUndefined();
		expect(events).toEqual([{ mediaFileId: "missing", markerCount: 0 }]);
	});

	test("a rejected hook becomes the production error code", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeArtifactCreate(() => rejectPluginHook("not this one"));
		await expect(host.runBeforeArtifactCreate(candidate)).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.hook_rejected",
		});
	});

	test("a failing hook is isolated, later hooks run and the candidate is frozen", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeArtifactCreate(() => {
			throw new Error("hook exploded");
		});
		host.hooks.beforeArtifactCreate(({ candidate: value }) => {
			expect(Object.isFrozen(value)).toBe(true);
			return { ...value, contentType: "text/vtt" };
		});

		expect(await host.runBeforeArtifactCreate(candidate)).toEqual({ ...candidate, contentType: "text/vtt" });
	});

	test("a failing hook failure is recorded in host.logs instead of vanishing", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeSeek(() => {
			throw new Error("seek hook exploded");
		});

		expect(await host.runBeforeSeek({ sessionId: "session-1", position: 42 })).toEqual({ sessionId: "session-1", position: 42 });
		expect(host.logs).toHaveLength(1);
		const [entry] = host.logs;
		expect(entry).toMatchObject({ level: "error", message: "Plugin beforeSeek hook failed" });
		expect(entry?.error).toBeInstanceOf(Error);
		expect(entry?.error instanceof Error ? entry.error.message : "").toBe("seek hook exploded");
	});

	test("logger.time records a start entry and a finish entry with the production duration shape", () => {
		const host = createPluginTestHost();
		const finish = host.logger.time("Processing video", { jobId: "job-1" });

		// The start entry lands immediately, before any finish.
		expect(host.logs).toEqual([{ level: "info", message: "Processing video", meta: { jobId: "job-1" } }]);

		finish("Processing completed", { attempt: 1 });

		expect(host.logs).toHaveLength(2);
		const finished = host.logs[1];
		expect(finished?.level).toBe("info");
		expect(finished?.message).toBe("Processing completed");
		expect(finished?.meta).toMatchObject({ attempt: 1 });
		expect(typeof finished?.meta?.durationMs).toBe("number");
		expect(finished?.meta?.duration).toMatch(DURATION_PATTERN);
		expect(finished?.meta).not.toHaveProperty("finishLabel");

		// A child logger keeps its base meta on both entries.
		const childFinish = host.logger.child({ jobId: "job-2" }).time("Child operation");
		childFinish("Child completed");

		expect(host.logs[2]).toMatchObject({ level: "info", message: "Child operation", meta: { jobId: "job-2" } });
		expect(host.logs[3]).toMatchObject({ level: "info", message: "Child completed", meta: { jobId: "job-2" } });
	});

	test("a hook may change its mutable fields but not the candidate identity", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeSeek(({ candidate: value }) => ({ ...value, position: 99 }));

		expect(await host.runBeforeSeek({ sessionId: "session-1", position: 42 })).toEqual({ sessionId: "session-1", position: 99 });

		const forbidden = createPluginTestHost();
		forbidden.hooks.beforeSeek(({ candidate: value }) => ({ ...value, sessionId: "other-session" }));

		await expect(forbidden.runBeforeSeek({ sessionId: "session-1", position: 42 })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.hook_candidate_invalid",
			params: { hook: "beforeSeek", field: "sessionId" },
		});
	});

	test("metadata and library hook refusals carry the production codes", async () => {
		const metadataCandidate = {
			type: "movie" as const,
			identity: { providerId: "fake", entityType: "movie" as const, externalId: "ext-1" },
			title: "One",
			artwork: [],
		};

		const allowed = createPluginTestHost();
		allowed.hooks.beforeMetadataSave(({ candidate: value }) => ({ ...value, title: "Uno" }));
		expect((await allowed.runBeforeMetadataSave(metadataCandidate)).title).toBe("Uno");

		const identityChange = createPluginTestHost();
		identityChange.hooks.beforeMetadataSave(({ candidate: value }) => ({
			...value,
			identity: { ...value.identity, externalId: "other" },
		}));
		await expect(identityChange.runBeforeMetadataSave(metadataCandidate)).rejects.toMatchObject({
			category: "validation",
			code: "metadata.identity_change",
			params: { hook: "beforeMetadataSave", field: "identity" },
		});

		const typeChange = createPluginTestHost();
		typeChange.hooks.beforeMetadataSave(({ candidate: value }) => ({ ...value, type: "tv_show" }));
		await expect(typeChange.runBeforeMetadataSave(metadataCandidate)).rejects.toMatchObject({
			category: "validation",
			code: "metadata.identity_change",
			params: { hook: "beforeMetadataSave", field: "type" },
		});

		// A change confined to identity.entityType is an invalid candidate in
		// production, not an identity change: only providerId/externalId move it.
		const entityTypeChange = createPluginTestHost();
		entityTypeChange.hooks.beforeMetadataSave(({ candidate: value }) => ({
			...value,
			identity: { ...value.identity, entityType: "tv_show" },
		}));
		await expect(entityTypeChange.runBeforeMetadataSave(metadataCandidate)).rejects.toMatchObject({
			category: "validation",
			code: "metadata.invalid_candidate",
			params: { hook: "beforeMetadataSave", field: "identity" },
		});

		// Identity is decided before the rest of the candidate, as in production:
		// a hook changing both `type` and `identity.entityType` refuses as an
		// identity change even when `identity` is the candidate's first key.
		const typeAndEntityType = createPluginTestHost();
		typeAndEntityType.hooks.beforeMetadataSave(({ candidate: value }) => ({
			identity: { ...value.identity, entityType: "tv_show" },
			type: "tv_show" as const,
			title: value.title,
			artwork: value.artwork,
		}));
		await expect(typeAndEntityType.runBeforeMetadataSave(metadataCandidate)).rejects.toMatchObject({
			category: "validation",
			code: "metadata.identity_change",
			params: { hook: "beforeMetadataSave", field: "type" },
		});

		const extraField = createPluginTestHost();
		extraField.hooks.beforeMetadataSave(({ candidate: value }) => Object.assign({}, value, { ownerId: "someone" }));
		await expect(extraField.runBeforeMetadataSave(metadataCandidate)).rejects.toMatchObject({
			category: "validation",
			code: "metadata.invalid_candidate",
			params: { hook: "beforeMetadataSave", field: "ownerId" },
		});

		const library = createPluginTestHost();
		library.hooks.beforeLibraryCreate(({ candidate: value }) => ({ ...value, type: "tv_shows" }));
		await expect(library.runBeforeLibraryCreate({ name: "Lib", type: "movies", paths: ["/media"] })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.library_candidate_invalid",
			params: { hook: "beforeLibraryCreate", field: "type" },
		});

		// The documented deviation: recognition refuses here with the generic code instead of dropping the candidate.
		const recognition = createPluginTestHost();
		recognition.hooks.beforeMediaRecognition(({ candidate: value }) => ({ ...value, type: "tv_show" }));
		await expect(recognition.runBeforeMediaRecognition({ type: "movie", title: "One" })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.hook_candidate_invalid",
			params: { hook: "beforeMediaRecognition", field: "type" },
		});
	});

	test("registered providers are initialized with the host context and answer provider lookups", async () => {
		const empty = createPluginTestHost();
		expect(await empty.providers.search({ type: "movie", query: "Fake" })).toEqual([]);
		expect(await empty.providers.getDetails("fake", "movie", "ext-1")).toBeNull();
		expect(await empty.providers.discover({ type: "movie", category: "trending" })).toBeNull();
		expect(await empty.providers.getGenres("movie")).toEqual([]);

		const host = createPluginTestHost();
		let context: MetadataProviderContext | undefined;
		await host.providers.register(
			fakeProvider({
				initialize: (ctx) => {
					context = ctx;
				},
				discover: async () => ({
					items: [{ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }],
					page: 1,
					totalPages: 1,
					totalResults: 1,
				}),
				getGenres: async () => [{ id: "1", name: "Drama" }],
			}),
		);

		expect(context?.config).toEqual({});
		expect(context?.logger).toBe(host.logger);
		if (context) await expect(context.http("https://example.org")).rejects.toMatchObject({ code: "plugin.test_host_unsupported" });

		expect(await host.providers.search({ type: "movie", query: "Fake" })).toEqual([
			{ providerId: "fake", results: [{ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }] },
		]);
		expect(await host.providers.search({ type: "movie", query: "Fake", providerId: "other" })).toEqual([]);
		expect(await host.providers.search({ type: "movie", query: "  " })).toEqual([]);
		expect(await host.providers.getDetails("fake", "movie", "ext-1")).toEqual({
			externalId: "ext-1",
			title: "Fake Title",
			releaseDate: "2026-01-01",
		});
		expect(await host.providers.getDetails("missing", "movie", "ext-1")).toBeNull();
		expect(await host.providers.getSeasonDetails("fake", "ext-1", 1)).toEqual({ externalId: "ext-1", seasonNumber: 1 });
		expect(await host.providers.resolveDetails("movie", "Fake")).toEqual({
			externalId: "ext-1",
			title: "Fake Title",
			releaseDate: "2026-01-01",
		});
		expect(await host.providers.discover({ type: "movie", category: "trending" })).toMatchObject({ providerId: "fake", totalResults: 1 });
		expect(await host.providers.getGenres("movie")).toEqual([{ id: "1", name: "Drama" }]);
		expect(await host.providers.getGenres("movie", "other")).toEqual([]);
	});

	test("a provider that throws is logged and skipped while other providers still answer", async () => {
		const host = createPluginTestHost();
		await host.providers.register(
			fakeProvider({
				id: "broken",
				search: () => Promise.reject(new Error("provider down")),
			}),
		);
		await host.providers.register(fakeProvider({ id: "working" }));

		expect(await host.providers.search({ type: "movie", query: "Fake" })).toEqual([
			{ providerId: "working", results: [{ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }] },
		]);
		expect(host.logs).toContainEqual(expect.objectContaining({ level: "error", message: "Provider broken failed" }));
	});

	test("a registered provider can return a logo image without a cast", async () => {
		const host = createPluginTestHost();
		const images: ProviderImageResult[] = [{ url: "https://example.org/logo.png", type: "logo" }];
		const provider = fakeProvider({ id: "with-logo", getImages: async () => images });

		await host.providers.register(provider);

		expect(await provider.getImages?.("movie", "ext-1")).toEqual(images);
	});

	test("a provider whose initialization fails is not registered and never searched", async () => {
		const host = createPluginTestHost();
		let searches = 0;
		const broken = fakeProvider({
			id: "broken-init",
			initialize: () => {
				throw new Error("init exploded");
			},
			search: () => {
				searches += 1;

				return Promise.resolve([{ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }]);
			},
		});

		await expect(host.providers.register(broken)).rejects.toThrow("init exploded");
		expect((await host.providers.list()).map((provider) => provider.id)).toEqual([]);
		expect(await host.providers.search({ type: "movie", query: "Fake" })).toEqual([]);
		expect(searches).toBe(0);

		// Nothing was left behind: the same id registers cleanly once initialization passes.
		await host.providers.register(fakeProvider({ id: "broken-init" }));
		expect((await host.providers.list()).map((provider) => provider.id)).toEqual(["broken-init"]);
	});

	test("a provider with no hits contributes no search group, like production", async () => {
		const host = createPluginTestHost();
		await host.providers.register(fakeProvider({ id: "empty", search: async () => [] }));
		await host.providers.register(fakeProvider({ id: "working" }));

		expect(await host.providers.search({ type: "movie", query: "Fake" })).toEqual([
			{ providerId: "working", results: [{ externalId: "ext-1", title: "Fake Title", releaseDate: "2026-01-01" }] },
		]);
		expect(await host.providers.search({ type: "movie", query: "Fake", providerId: "empty" })).toEqual([]);
	});

	test("subtitle providers are initialized at registration like metadata providers", async () => {
		const host = createPluginTestHost();
		let context: SubtitleProviderContext | undefined;
		await host.subtitles.register(
			fakeSubtitleProvider({
				initialize: (ctx) => {
					context = ctx;
				},
			}),
		);

		expect(context?.config).toEqual({});
		expect(context?.logger).toBe(host.logger);

		const failing = createPluginTestHost();
		await expect(
			failing.subtitles.register(
				fakeSubtitleProvider({
					initialize: () => Promise.reject(new Error("subtitle init exploded")),
				}),
			),
		).rejects.toThrow("subtitle init exploded");
		// The failed registration left nothing behind: the same id registers cleanly afterwards.
		await failing.subtitles.register(fakeSubtitleProvider());
	});

	test("registrations refuse duplicate ids and invalid definitions with production codes", async () => {
		const host = createPluginTestHost();

		await host.providers.register(fakeProvider({ id: "dup" }));
		await expect(host.providers.register(fakeProvider({ id: "dup" }))).rejects.toMatchObject({
			category: "validation",
			code: "plugin.entity_duplicate",
			params: { id: "dup" },
		});

		await expect(host.providers.register(fakeProvider({ id: "no-version", version: "" }))).rejects.toMatchObject({
			category: "validation",
			code: "plugin.entity_invalid",
		});
		// A malformed entity refuses as invalid even when its id is also a duplicate.
		await expect(host.providers.register(fakeProvider({ id: "dup", version: "" }))).rejects.toMatchObject({
			category: "validation",
			code: "plugin.entity_invalid",
		});

		await host.subtitles.register(fakeSubtitleProvider({ id: "subs-dup" }));
		await expect(host.subtitles.register(fakeSubtitleProvider({ id: "subs-dup" }))).rejects.toMatchObject({
			code: "plugin.entity_duplicate",
			params: { id: "subs-dup" },
		});

		await host.media.registerAnalyzer({ id: "analyzer-dup", name: "Analyzer", version: "1", analyze: () => undefined });
		expect(() => host.media.registerAnalyzer({ id: "analyzer-dup", name: "Analyzer", version: "1", analyze: () => undefined })).toThrow(
			expect.objectContaining({ code: "plugin.entity_duplicate", params: { id: "analyzer-dup" } }),
		);

		expect(() => host.jobs.register({ name: "", handler: async () => undefined })).toThrow(
			expect.objectContaining({ code: "plugin.job_name_required" }),
		);
		await host.jobs.register({ name: "sync", handler: async () => undefined });
		expect(() => host.jobs.register({ name: "sync", handler: async () => undefined })).toThrow(
			expect.objectContaining({ code: "plugin.job_duplicate", params: { job: "sync" } }),
		);

		// A job without a handler function refuses like production — after the
		// name check, before the schedule is validated.
		const noHandler = { name: "no-handler", schedule: { cron: "61 * * * *" } } as unknown as PluginJobDefinition;
		expect(() => host.jobs.register(noHandler)).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.job_handler_missing",
				params: { plugin: "test-plugin", job: "no-handler" },
			}),
		);

		expect(() => host.jobs.register({ name: "bad-cron", schedule: { cron: "61 * * * *" }, handler: async () => undefined })).toThrow(
			expect.objectContaining({ category: "validation", code: "worker.cron_invalid", params: { expression: "61 * * * *" } }),
		);
		await host.jobs.register({ name: "good-cron", schedule: { cron: "0 9 * * 1-5" }, handler: async () => undefined });
		// The schedule check runs before the duplicate check, as in production.
		expect(() => host.jobs.register({ name: "sync", schedule: { cron: "61 * * * *" }, handler: async () => undefined })).toThrow(
			expect.objectContaining({ code: "worker.cron_invalid" }),
		);

		expect(() => host.tasks.register({ id: "nightly", name: "", description: "Nightly", run: async () => undefined })).toThrow(
			expect.objectContaining({ code: "plugin.scheduled_task_invalid" }),
		);

		// A scheduled task without a run function refuses like production — before the id/name gate — and registers nothing.
		const noRun = { id: "no-run", name: "No run" } as unknown as PluginScheduledTaskDefinition;
		expect(() => host.tasks.register(noRun)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.scheduled_task_invalid" }),
		);
		const badRun = { id: "bad-run", name: "Bad run", run: "now" } as unknown as PluginScheduledTaskDefinition;
		expect(() => host.tasks.register(badRun)).toThrow(expect.objectContaining({ code: "plugin.scheduled_task_invalid" }));
		const notAnObject = "no-run" as unknown as PluginScheduledTaskDefinition;
		expect(() => host.tasks.register(notAnObject)).toThrow(expect.objectContaining({ code: "plugin.scheduled_task_invalid" }));
		const nullTask = null as unknown as PluginScheduledTaskDefinition;
		expect(() => host.tasks.register(nullTask)).toThrow(expect.objectContaining({ code: "plugin.scheduled_task_invalid" }));
		// Both problems at once: the run refusal wins, as in production.
		const badIdAndNoRun = { id: "", name: "Bad both" } as unknown as PluginScheduledTaskDefinition;
		expect(() => host.tasks.register(badIdAndNoRun)).toThrow("must have a run function");
		expect(host.registeredTasks.some((task) => task.id === "no-run" || task.id === "bad-run")).toBe(false);

		// A duplicate scheduled task id refuses like production activation:
		// `plugin.scheduled_task_failed` for the plugin, whatever the name.
		await host.tasks.register({ id: "nightly", name: "Nightly", description: "Nightly", run: async () => undefined });
		expect(() => host.tasks.register({ id: "nightly", name: "Other nightly", description: "Copy", run: async () => undefined })).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.scheduled_task_failed",
				params: { plugin: "test-plugin" },
			}),
		);
		// The same name under a different id is a different task in production too.
		await host.tasks.register({ id: "nightly-2", name: "Nightly", description: "Second", run: async () => undefined });
		expect(host.registeredTasks.map((task) => task.id)).toEqual(["nightly", "nightly-2"]);
	});

	test("registers a job with server-owned identity and trigger ids", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register<{ id: string }, string>({
			title: "Nightly cleanup",
			triggers: [{ type: "daily", timeOfDay: "03:00" }],
			handler: async (job) => `cleaned ${job.data.id}`,
		});

		expect(registration.id).toBe("test-plugin:job-1");
		expect(registration.name).toBe("job-1");
		expect(registration.triggerIds).toEqual(["trigger-1"]);
		expect(host.registeredJobs[0]?.triggers).toEqual([{ id: "trigger-1", type: "daily", timeOfDay: "03:00" }]);

		await registration.enqueue({ id: "a" }, { dedupeKey: "a" });
		const handles = await registration.enqueueMany([{ data: { id: "b" } }, { data: { id: "c" } }], { operationId: "op-1" });
		expect(host.enqueuedJobs.map((job) => [job.name, job.data])).toEqual([
			["job-1", { id: "a" }],
			["job-1", { id: "b" }],
			["job-1", { id: "c" }],
		]);
		expect(handles.map((handle) => handle.operationId)).toEqual(["op-1", "op-1"]);
		expect(await host.runJob(registration.id, { id: "d" })).toBe("cleaned d");
	});

	test("enqueueMany handles carry each item's effective operationId, like the server batch", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({ name: "sync", handler: async () => undefined });

		const handles = await registration.enqueueMany([{ data: { id: "a" }, options: { operationId: "op-custom" } }, { data: { id: "b" } }], {
			operationId: "op-batch",
		});

		expect(handles.map((handle) => handle.operationId)).toEqual(["op-custom", "op-batch"]);
		expect(host.enqueuedJobs.map((job) => job.options?.operationId)).toEqual(["op-custom", "op-batch"]);
	});

	test("a duplicate dedupeKey returns the pending job handle without enqueueing twice", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({ name: "sync", handler: async () => undefined });

		const first = await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a", operationId: "op-first" });
		const duplicate = await host.jobs.enqueue("sync", { id: "a-again" }, { dedupeKey: "sync:a", operationId: "op-other" });

		expect(duplicate).toEqual(first);
		expect(host.enqueuedJobs).toEqual([{ name: "sync", data: { id: "a" }, options: { dedupeKey: "sync:a", operationId: "op-first" } }]);
	});

	test("an omitted operationId is generated on enqueue and shared with a dedupe hit, like the server", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({ name: "sync", handler: async () => undefined });

		const first = await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a" });
		const duplicate = await host.jobs.enqueue("sync", { id: "a-again" }, { dedupeKey: "sync:a", operationId: "op-other" });

		expect(typeof first.operationId).toBe("string");
		expect(first.operationId?.length ?? 0).toBeGreaterThan(0);
		expect(duplicate).toEqual(first);
		expect(host.enqueuedJobs).toHaveLength(1);
		expect(host.enqueuedJobs[0]?.options?.operationId).toBe(first.operationId);

		const separate = await registration.enqueue({ id: "b" });
		expect(typeof separate.operationId).toBe("string");
		expect(separate.operationId).not.toBe(first.operationId);
		expect(separate.id).not.toBe(first.id);
		expect(host.enqueuedJobs[1]?.options?.operationId).toBe(separate.operationId);
	});

	test("enqueueMany without an operationId generates one shared operation and dedupe hits return the existing row's", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({ name: "sync", handler: async () => undefined });

		const pending = await registration.enqueue({ id: "pending" }, { dedupeKey: "sync:pending" });
		const handles = await registration.enqueueMany([
			{ data: { id: "pending-again" }, options: { dedupeKey: "sync:pending" } },
			{ data: { id: "a" }, options: { dedupeKey: "sync:a" } },
			{ data: { id: "a-again" }, options: { dedupeKey: "sync:a" } },
		]);

		expect(typeof pending.operationId).toBe("string");
		expect(pending.operationId?.length ?? 0).toBeGreaterThan(0);
		expect(handles[0]).toEqual(pending);
		expect(handles[1]?.id).toBe(handles[2]?.id);
		expect(handles[2]?.operationId).toBe(handles[1]?.operationId);
		expect(typeof handles[1]?.operationId).toBe("string");
		expect(handles[1]?.operationId?.length ?? 0).toBeGreaterThan(0);
		expect(handles[1]?.operationId).not.toBe(pending.operationId);
		expect(host.enqueuedJobs.map((job) => job.data)).toEqual([{ id: "pending" }, { id: "a" }]);
		expect(host.enqueuedJobs[1]?.options?.operationId).toBe(handles[1]?.operationId);
	});

	test("dedupeKey is scoped to its job and jobs without a key are never deduped", async () => {
		const host = createPluginTestHost();
		const sync = await host.jobs.register({ name: "sync", handler: async () => undefined });
		const other = await host.jobs.register({ name: "other", handler: async () => undefined });

		const syncHandle = await sync.enqueue(null, { dedupeKey: "shared" });
		const otherHandle = await other.enqueue(null, { dedupeKey: "shared" });
		const unkeyedA = await sync.enqueue(null);
		const unkeyedB = await sync.enqueue(null);

		expect(otherHandle.id).not.toBe(syncHandle.id);
		expect(unkeyedB.id).not.toBe(unkeyedA.id);
		expect(host.enqueuedJobs.map((job) => job.name)).toEqual(["sync", "other", "sync", "sync"]);
	});

	test("a dedupeKey is held while its job runs and released when the run settles", async () => {
		const host = createPluginTestHost();
		const holder: { registration?: Awaited<ReturnType<typeof host.jobs.register>> | undefined } = {};
		let duringRun: { enqueued: number } | undefined;
		const registration = await host.jobs.register({
			name: "sync",
			handler: async (job) => {
				if (job.data && typeof job.data === "object" && "fail" in job.data) throw new TestJobError("broken");
				await holder.registration?.enqueue({ id: "during" }, { dedupeKey: "sync:held" });
				duringRun = { enqueued: host.enqueuedJobs.length };

				return "done";
			},
		});
		holder.registration = registration;

		const first = await registration.enqueue({ id: "a" }, { dedupeKey: "sync:held", operationId: "op-first" });
		expect(await host.runJob("sync", { id: "a" })).toBe("done");
		// While the handler ran, the running job still owned the key: no second entry.
		expect(duringRun).toEqual({ enqueued: 1 });

		const afterComplete = await registration.enqueue({ id: "b" }, { dedupeKey: "sync:held", operationId: "op-second" });
		expect(afterComplete.id).not.toBe(first.id);
		expect(host.enqueuedJobs.map((job) => job.data)).toEqual([{ id: "a" }, { id: "b" }]);

		const failing = await registration.enqueue({ fail: true }, { dedupeKey: "sync:failed" });
		await expect(host.runJob("sync", { fail: true })).rejects.toBeInstanceOf(TestJobError);
		const afterFailure = await registration.enqueue({ fail: true }, { dedupeKey: "sync:failed" });

		expect(afterFailure.id).not.toBe(failing.id);
		expect(host.enqueuedJobs).toHaveLength(4);
	});

	test("a driver run releases a dedupeKey only by its given operationId, else by its data", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({ name: "sync", handler: async () => "done" });

		const first = await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a", operationId: "op-first" });
		// A run naming a different operation releases nothing, even when its
		// data matches the pending job exactly.
		expect(await host.runJob("sync", { id: "a" }, { operationId: "op-other" })).toBe("done");
		expect(await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a", operationId: "op-second" })).toEqual(first);
		expect(host.enqueuedJobs).toHaveLength(1);

		// The matching operation releases the key whatever data the run carries.
		expect(await host.runJob("sync", { id: "different" }, { operationId: "op-first" })).toBe("done");
		const afterRelease = await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a", operationId: "op-second" });
		expect(afterRelease.id).not.toBe(first.id);
		expect(host.enqueuedJobs).toHaveLength(2);

		// Without an operationId the run matches by data, and only by data.
		expect(await host.runJob("sync", { id: "unrelated" })).toBe("done");
		expect(await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a", operationId: "op-third" })).toEqual(afterRelease);
		expect(host.enqueuedJobs).toHaveLength(2);
		expect(await host.runJob("sync", { id: "a" })).toBe("done");
		const afterDataRelease = await registration.enqueue({ id: "a" }, { dedupeKey: "sync:a", operationId: "op-third" });
		expect(afterDataRelease.id).not.toBe(afterRelease.id);
		expect(host.enqueuedJobs).toHaveLength(3);
	});

	test("enqueueMany dedupes duplicates inside the batch and against pending jobs", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({ name: "sync", handler: async () => undefined });

		const pending = await registration.enqueue({ id: "pending" }, { dedupeKey: "sync:pending", operationId: "op-pending" });
		const handles = await registration.enqueueMany(
			[
				{ data: { id: "pending-again" }, options: { dedupeKey: "sync:pending" } },
				{ data: { id: "a" }, options: { dedupeKey: "sync:a" } },
				{ data: { id: "a-again" }, options: { dedupeKey: "sync:a", operationId: "op-duplicate" } },
				{ data: { id: "c" } },
			],
			{ operationId: "op-batch" },
		);

		expect(handles[0]).toEqual(pending);
		expect(handles[1]?.id).toBe(handles[2]?.id);
		expect([handles[1]?.operationId, handles[2]?.operationId]).toEqual(["op-batch", "op-batch"]);
		expect(handles[3]?.operationId).toBe("op-batch");
		expect(handles[3]?.id).not.toBe(handles[1]?.id);
		expect(host.enqueuedJobs.map((job) => job.data)).toEqual([{ id: "pending" }, { id: "a" }, { id: "c" }]);
	});

	test("runJobWithRetries holds the dedupeKey between attempts and releases it at the end", async () => {
		const host = createPluginTestHost();
		let attempts = 0;
		const registration = await host.jobs.register({
			name: "flaky",
			handler: async () => {
				attempts += 1;
				if (attempts === 1) throw new TestJobError("first attempt");
				await registration.enqueue({ id: "x" }, { dedupeKey: "flaky:x" });

				return "recovered";
			},
		});

		const first = await registration.enqueue({ id: "x" }, { dedupeKey: "flaky:x" });
		const result = await host.runJobWithRetries("flaky", { id: "x" }, { attempts: 2 });

		expect(result.error).toBeUndefined();
		expect(host.enqueuedJobs).toHaveLength(1);
		const afterRetries = await registration.enqueue({ id: "x" }, { dedupeKey: "flaky:x" });

		expect(afterRetries.id).not.toBe(first.id);
		expect(host.enqueuedJobs).toHaveLength(2);
	});

	test("dedupe state is per host and a disposed host refuses enqueue", async () => {
		const firstHost = createPluginTestHost();
		const secondHost = createPluginTestHost();
		const first = await firstHost.jobs.register({ name: "sync", handler: async () => undefined });
		const second = await secondHost.jobs.register({ name: "sync", handler: async () => undefined });

		await first.enqueue(null, { dedupeKey: "shared" });
		await second.enqueue(null, { dedupeKey: "shared" });

		expect(firstHost.enqueuedJobs).toHaveLength(1);
		expect(secondHost.enqueuedJobs).toHaveLength(1);

		await firstHost.dispose();
		await expect(first.enqueue(null, { dedupeKey: "shared" })).rejects.toMatchObject({ code: "plugin.scope_disposed" });
		expect(firstHost.enqueuedJobs).toHaveLength(1);
	});

	test("named jobs stay addressable by name while legacy trigger ids are normalized", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({
			name: "sync",
			schedule: { cron: "0 9 * * 1-5", defaultTriggers: [{ type: "startup" }] },
			handler: async () => "ok",
		});

		expect(registration.id).toBe("test-plugin:sync");
		expect(registration.triggerIds).toEqual(["trigger-1"]);
		expect(host.registeredJobs[0]?.schedule?.defaultTriggers).toEqual([{ id: "trigger-1", type: "startup" }]);

		await registration.enqueue(null);
		await host.jobs.enqueue("sync", { legacy: true });
		expect(host.enqueuedJobs.map((job) => job.name)).toEqual(["sync", "sync"]);
		expect(host.enqueuedJobs[1]?.data).toEqual({ legacy: true });
		expect(await host.runJob("sync", null)).toBe("ok");
	});

	test("legacy scheduled tasks register without caller-invented ids", async () => {
		const host = createPluginTestHost();
		await host.tasks.register({
			defaultTriggers: [{ type: "interval", intervalMinutes: 30 }],
			run: async () => "refreshed",
		});

		const task = host.registeredTasks[0];
		expect(task?.id).toBe("task-1");
		expect(task?.defaultTriggers).toEqual([{ id: "trigger-1", type: "interval", intervalMinutes: 30 }]);
		expect(await host.runTask("task-1")).toBe("refreshed");
	});

	test("jobs and scheduled tasks share one worker namespace", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({ name: "cleanup-intros", handler: async () => undefined });
		expect(() => host.tasks.register({ id: "cleanup-intros", name: "Cleanup", run: async () => undefined })).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.scheduled_task_failed",
				params: { plugin: "test-plugin" },
			}),
		);

		const reverse = createPluginTestHost();
		await reverse.tasks.register({ id: "cleanup-intros", name: "Cleanup", run: async () => undefined });
		expect(() => reverse.jobs.register({ name: "cleanup-intros", handler: async () => undefined })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.job_duplicate", params: { job: "cleanup-intros" } }),
		);
	});

	test("generated trigger ids never duplicate an explicit id from another job or task", async () => {
		const host = createPluginTestHost();
		const first = await host.jobs.register({
			name: "first",
			triggers: [{ id: "trigger-1", type: "startup" }],
			handler: async () => undefined,
		});
		const second = await host.jobs.register({
			name: "second",
			triggers: [
				{ type: "daily", timeOfDay: "03:00" },
				{ type: "interval", intervalMinutes: 30 },
			],
			handler: async () => undefined,
		});
		await host.tasks.register({
			id: "legacy",
			name: "Legacy",
			description: "Legacy task",
			defaultTriggers: [{ type: "startup" }],
			run: async () => undefined,
		});
		const third = await host.jobs.register({
			name: "third",
			schedule: { defaultTriggers: [{ type: "startup" }] },
			handler: async () => undefined,
		});

		expect(first.triggerIds).toEqual(["trigger-1"]);
		expect(second.triggerIds).toEqual(["trigger-2", "trigger-3"]);
		expect(host.registeredTasks[0]?.defaultTriggers).toEqual([{ id: "trigger-4", type: "startup" }]);
		expect(third.triggerIds).toEqual(["trigger-5"]);
		expect(host.registeredJobs[2]?.schedule?.defaultTriggers).toEqual([{ id: "trigger-5", type: "startup" }]);
	});

	test("generated trigger ids skip explicit ids declared later in the same list, in declaration order", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({
			name: "ordered",
			triggers: [
				{ id: "", type: "startup" },
				{ id: "trigger-1", type: "daily", timeOfDay: "03:00" },
				{ type: "interval", intervalMinutes: 30 },
			],
			handler: async () => undefined,
		});

		expect(registration.triggerIds).toEqual(["trigger-2", "trigger-1", "trigger-3"]);
		expect(host.registeredJobs[0]?.triggers).toEqual([
			{ id: "trigger-2", type: "startup" },
			{ id: "trigger-1", type: "daily", timeOfDay: "03:00" },
			{ id: "trigger-3", type: "interval", intervalMinutes: 30 },
		]);
	});

	test("explicit trigger ids are preserved across jobs like the server, duplicates included", async () => {
		const host = createPluginTestHost();
		const first = await host.jobs.register({
			name: "first",
			triggers: [{ id: "custom", type: "startup" }],
			handler: async () => undefined,
		});
		const second = await host.jobs.register({
			name: "second",
			triggers: [
				{ id: "custom", type: "startup" },
				{ type: "daily", timeOfDay: "03:00" },
			],
			handler: async () => undefined,
		});

		expect(first.triggerIds).toEqual(["custom"]);
		expect(second.triggerIds).toEqual(["custom", "trigger-1"]);
	});

	test("a failed job registration releases its trigger ids for later registrations", async () => {
		const host = createPluginTestHost();
		expect(() =>
			host.jobs.register({
				name: "bad-backoff",
				triggers: [
					{ id: "trigger-1", type: "startup" },
					{ type: "daily", timeOfDay: "03:00" },
				],
				options: { backoff: { type: "random", delayMs: 10 } as unknown as { type: "fixed"; delayMs: number } },
				handler: async () => undefined,
			}),
		).toThrow(expect.objectContaining({ code: "plugin.job_options_invalid" }));

		const registration = await host.jobs.register({
			name: "good",
			triggers: [{ type: "startup" }],
			handler: async () => undefined,
		});

		expect(host.registeredJobs.map((job) => job.name)).toEqual(["good"]);
		expect(registration.triggerIds).toEqual(["trigger-1"]);
	});

	test("concurrent registrations of one provider id register exactly once", async () => {
		const host = createPluginTestHost();
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const first = host.providers.register(fakeProvider({ id: "race", initialize: () => gate }));
		const second = host.providers.register(fakeProvider({ id: "race", initialize: () => gate }));

		release();

		const settled = await Promise.allSettled([first, second]);
		const failures = settled.flatMap((result) => (result.status === "rejected" ? [result.reason] : []));
		expect(settled.filter((result) => result.status === "fulfilled")).toHaveLength(1);
		expect(failures).toHaveLength(1);
		expect(failures[0]).toMatchObject({ category: "validation", code: "plugin.entity_duplicate", params: { id: "race" } });
		expect((await host.providers.list()).map((provider) => provider.id)).toEqual(["race"]);

		const subtitles = createPluginTestHost();
		let releaseSubtitle!: () => void;
		const subtitleGate = new Promise<void>((resolve) => {
			releaseSubtitle = resolve;
		});
		const firstSubtitle = subtitles.subtitles.register(fakeSubtitleProvider({ id: "race", initialize: () => subtitleGate }));
		const secondSubtitle = subtitles.subtitles.register(fakeSubtitleProvider({ id: "race", initialize: () => subtitleGate }));

		releaseSubtitle();

		const subtitleSettled = await Promise.allSettled([firstSubtitle, secondSubtitle]);
		const subtitleFailures = subtitleSettled.flatMap((result) => (result.status === "rejected" ? [result.reason] : []));
		expect(subtitleSettled.filter((result) => result.status === "fulfilled")).toHaveLength(1);
		expect(subtitleFailures).toHaveLength(1);
		expect(subtitleFailures[0]).toMatchObject({ category: "validation", code: "plugin.entity_duplicate", params: { id: "race" } });
	});

	test("registration caps refuse the entry past the production limit", async () => {
		const providers = createPluginTestHost();
		for (let index = 0; index < 128; index++) await providers.providers.register(fakeProvider({ id: `p-${index}` }));
		await expect(providers.providers.register(fakeProvider({ id: "p-128" }))).rejects.toMatchObject({
			code: "plugin.registration_limit.providers",
			params: { limit: 128 },
		});

		const host = createPluginTestHost();
		for (let index = 0; index < 32; index++) await host.jobs.register({ name: `job-${index}`, handler: async () => undefined });
		expect(() => host.jobs.register({ name: "job-32", handler: async () => undefined })).toThrow(
			expect.objectContaining({ code: "plugin.registration_limit.jobs", params: { limit: 32 } }),
		);

		for (let index = 0; index < 32; index++) {
			await host.tasks.register({ id: `task-${index}`, name: `Task ${index}`, description: "Seeded", run: async () => undefined });
		}
		expect(() => host.tasks.register({ id: "task-32", name: "Task 32", description: "One too many", run: async () => undefined })).toThrow(
			expect.objectContaining({ code: "plugin.registration_limit.scheduled_tasks", params: { limit: 32 } }),
		);

		for (let index = 0; index < 64; index++)
			await host.routes.register(route({ method: "GET", path: `/r/${index}`, access: "user", handler: () => ok(null) }));
		expect(() => host.routes.register(route({ method: "GET", path: "/r/64", access: "user", handler: () => ok(null) }))).toThrow(
			expect.objectContaining({ code: "plugin.registration_limit.routes", params: { limit: 64 } }),
		);
	});

	test("ffmpeg frame and sprite requests are validated before the stub answers", async () => {
		const host = createPluginTestHost();

		await expect(host.ffmpeg.extractFrame({ mediaFileId: "mf-1", timeMs: -1 })).rejects.toMatchObject({
			code: "plugin.ffmpeg.invalid_request",
		});
		await expect(host.ffmpeg.extractFrame({ mediaFileId: "mf-1", timeMs: 0, width: 10 })).rejects.toMatchObject({
			code: "plugin.ffmpeg.invalid_request",
		});
		await expect(
			host.ffmpeg.extractSprite({ mediaFileId: "mf-1", timeMs: [0, 1000], width: 320, height: 180, columns: 3 }),
		).rejects.toMatchObject({ code: "plugin.ffmpeg.invalid_request" });
		await expect(host.ffmpeg.extractSprite({ mediaFileId: "mf-1", timeMs: [], width: 320, height: 180, columns: 1 })).rejects.toMatchObject(
			{
				code: "plugin.ffmpeg.invalid_request",
			},
		);
		expect(await host.ffmpeg.extractFrame({ mediaFileId: "mf-1", timeMs: 0 })).toEqual({
			content: new Uint8Array([0]),
			contentType: "image/webp",
		});

		// A format outside the TS union arrives only from a JS plugin; production does not refuse it.
		const pngFrame = { mediaFileId: "mf-1", timeMs: 0, format: "png" } as unknown as FrameExtractionRequest;
		expect(await host.ffmpeg.extractFrame(pngFrame)).toEqual({ content: new Uint8Array([0]), contentType: "image/webp" });
		const pngSprite = {
			mediaFileId: "mf-1",
			timeMs: [0],
			width: 320,
			height: 180,
			columns: 1,
			format: "png",
		} as unknown as SpriteExtractionRequest;
		expect(await host.ffmpeg.extractSprite(pngSprite)).toEqual({
			content: new Uint8Array([0]),
			contentType: "image/webp",
			frameWidth: 320,
			frameHeight: 180,
			columns: 1,
			rows: 1,
		});
	});

	test("seeded ffmpeg frame and sprite results come back unchanged, still after validation", async () => {
		const host = createPluginTestHost();
		host.setFfmpegFrameResult({ content: new Uint8Array([9, 8]), contentType: "image/jpeg" });
		host.setFfmpegSpriteResult({
			content: new Uint8Array([7]),
			contentType: "image/webp",
			frameWidth: 320,
			frameHeight: 180,
			columns: 2,
			rows: 1,
		});

		expect(await host.ffmpeg.extractFrame({ mediaFileId: "mf-1", timeMs: 5, format: "jpeg" })).toEqual({
			content: new Uint8Array([9, 8]),
			contentType: "image/jpeg",
		});
		await expect(host.ffmpeg.extractFrame({ mediaFileId: "mf-1", timeMs: -1 })).rejects.toMatchObject({
			code: "plugin.ffmpeg.invalid_request",
		});
		expect(await host.ffmpeg.extractSprite({ mediaFileId: "mf-1", timeMs: [0, 1000], width: 320, height: 180, columns: 2 })).toEqual({
			content: new Uint8Array([7]),
			contentType: "image/webp",
			frameWidth: 320,
			frameHeight: 180,
			columns: 2,
			rows: 1,
		});

		host.resetFfmpegFrameResult();
		expect(await host.ffmpeg.extractFrame({ mediaFileId: "mf-1", timeMs: 5 })).toEqual({
			content: new Uint8Array([0]),
			contentType: "image/webp",
		});
	});

	test("a successful artifact write emits artifact.created and a usable URL", async () => {
		const host = hostWithMediaFile();
		const seen: string[] = [];
		host.events.on("artifact.created", (payload) => {
			seen.push(payload.artifactId);
		});

		const written = await host.artifacts.write({
			mediaFileId: "mf-1",
			kind: "chapters",
			contentType: "application/json",
			content: new Uint8Array([1, 2, 3, 4]),
		});
		expect(seen).toEqual([written.id]);
		expect(written.url).toBe(`/v1/media-files/mf-1/artifacts/${written.id}`);
		expect(host.getArtifactContent(written.id)).toEqual(new Uint8Array([1, 2, 3, 4]));
	});

	test("an artifact hook may not change the write's identity or size", async () => {
		const host = hostWithMediaFile();
		host.hooks.beforeArtifactCreate(({ candidate: value }) => ({ ...value, mediaFileId: "other" }));

		await expect(
			host.artifacts.write({ mediaFileId: "mf-1", kind: "chapters", contentType: "application/json", content: new Uint8Array(8) }),
		).rejects.toMatchObject({ code: "plugin.artifact_candidate_invalid" });
	});

	test("access policies fail closed and duplicate ids are refused", async () => {
		const host = createPluginTestHost();
		host.access.register({
			id: "down",
			beforeAccess: () => {
				throw new Error("policy service down");
			},
		});
		expect(await host.checkAccess({ userId: "u1", resource: "stream", action: "play" })).toEqual({
			allowed: false,
			code: "PLUGIN_ACCESS_UNAVAILABLE",
			message: "Access could not be verified",
		});
		expect(() => host.access.register({ id: "down", beforeAccess: () => undefined })).toThrow(
			expect.objectContaining({ category: "conflict", code: "plugin.access_policy_duplicate", params: { policy: "down" } }),
		);
	});

	test("event handler failures never reach the publisher and duplicates run once", async () => {
		const host = createPluginTestHost();
		const seen: string[] = [];
		const handler = (): void => {
			seen.push("called");
			throw new Error("handler exploded");
		};
		host.events.on("artifact.created", handler);
		host.events.on("artifact.created", handler);

		await expect(
			host.emit("artifact.created", { mediaFileId: "mf-1", artifactId: "a-1", artifactType: "chapters" }),
		).resolves.toBeUndefined();
		expect(seen).toEqual(["called"]);
	});

	test("storage uses JSON values and serializes concurrent updates per key", async () => {
		const host = createPluginTestHost();
		await host.storage.set("at", { date: new Date("2026-01-01T00:00:00.000Z") });
		expect(await host.storage.get("at")).toEqual({ date: "2026-01-01T00:00:00.000Z" });

		await Promise.all([
			host.storage.update("count", (current) => ((current as number | undefined) ?? 0) + 1),
			host.storage.update("count", (current) => ((current as number | undefined) ?? 0) + 1),
		]);
		expect(await host.storage.get("count")).toBe(2);
	});

	test("storage serializes set and delete with an in-flight update per key", async () => {
		const host = createPluginTestHost();
		await host.storage.set("count", 0);

		let releaseUpdate!: () => void;
		const updateGate = new Promise<void>((resolve) => {
			releaseUpdate = resolve;
		});
		const updating = host.storage.update("count", async (current) => {
			await updateGate;
			return (current as number) + 1;
		});
		const setting = host.storage.set("count", 40);
		releaseUpdate();
		await Promise.all([updating, setting]);
		expect(await host.storage.get("count")).toBe(40);

		let releaseSecondUpdate!: () => void;
		const deleteGate = new Promise<void>((resolve) => {
			releaseSecondUpdate = resolve;
		});
		const updatingAgain = host.storage.update("count", async (current) => {
			await deleteGate;
			return (current as number) + 1;
		});
		const deleting = host.storage.delete("count");
		releaseSecondUpdate();
		await Promise.all([updatingAgain, deleting]);
		expect(await host.storage.get("count")).toBeUndefined();
	});

	test("a storage write re-entered on the same key is refused instead of deadlocking", async () => {
		const host = createPluginTestHost();
		await host.storage.set("count", 1);

		await expect(
			host.storage.update("count", async (current) => {
				await host.storage.set("count", 2);
				return current;
			}),
		).rejects.toMatchObject({ category: "conflict", code: "plugin.storage.lock_reentered", params: { key: "count" } });
		// The refused write changed nothing, and the outer lock was released.
		expect(await host.storage.get("count")).toBe(1);
		await host.storage.set("count", 3);
		expect(await host.storage.get("count")).toBe(3);

		// The guard is per key, not a blanket ban on nested writes.
		await host.storage.update("count", async (current) => {
			await host.storage.set("other", "ok");
			return current;
		});
		expect(await host.storage.get("other")).toBe("ok");

		// A write scheduled from the update's context but run after it settled
		// is not re-entrant: the lock is free again.
		let fireDeferred!: () => void;
		const deferred = new Promise<void>((resolve) => {
			fireDeferred = resolve;
		});
		const deferredWrites: Array<Promise<void>> = [];
		await host.storage.update("count", (current) => {
			deferredWrites.push(deferred.then(() => host.storage.set("count", 4)));
			return current;
		});
		fireDeferred();
		await Promise.all(deferredWrites);
		expect(await host.storage.get("count")).toBe(4);
	});

	test("invalid storage keys and blobs are refused with stable codes", async () => {
		const host = createPluginTestHost();
		const failed = host.storage.set("bad/key", 1);
		expect(failed).toBeInstanceOf(Promise);
		await expect(failed).rejects.toBeInstanceOf(PluginTestHostError);
		await expect(host.storage.set("bad/key", 1)).rejects.toMatchObject({ code: "plugin.storage.invalid_key" });
		await expect(host.storage.set("_leading_underscore", 1)).rejects.toMatchObject({ code: "plugin.storage.invalid_key" });

		await expect(
			host.storage.putBlob("blob", new Uint8Array([1]), { contentType: "application/json", expiresInMs: 0 }),
		).rejects.toMatchObject({
			code: "plugin.blob.invalid_retention",
		});
	});

	test("storage writes refuse a new key past PLUGIN_MAX_STORAGE_KEYS and keep overwrites working", async () => {
		const host = createPluginTestHost();
		for (let index = 0; index < PLUGIN_MAX_STORAGE_KEYS; index++) await host.storage.set(`key-${index}`, 1);

		await expect(host.storage.set("one-too-many", 1)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.storage_quota_exceeded",
			params: { maxKeys: PLUGIN_MAX_STORAGE_KEYS },
		});
		await expect(host.storage.update("another-new-key", () => 1)).rejects.toMatchObject({
			code: "plugin.storage_quota_exceeded",
			params: { maxKeys: PLUGIN_MAX_STORAGE_KEYS },
		});

		await host.storage.set("key-0", 2);
		expect(await host.storage.get("key-0")).toBe(2);
		await expect(host.storage.update("key-0", () => 3)).resolves.toBe(3);

		await host.storage.delete("key-0");
		await host.storage.set("freed-key", 4);
		expect(await host.storage.get("freed-key")).toBe(4);
	});

	test("overwriting a blob is not charged twice against the quota", async () => {
		const host = createPluginTestHost();
		const chunk = (): Uint8Array => new Uint8Array(19 * 1024 * 1024);
		const options = { contentType: "application/json", expiresInMs: 60_000 };
		for (const key of ["a", "b", "c", "d", "e"]) await host.storage.putBlob(key, chunk(), options);

		await expect(host.storage.putBlob("a", chunk(), options)).resolves.toMatchObject({ size: 19 * 1024 * 1024 });
	});

	test("hooks, access policies and event handlers are time-boxed", async () => {
		const hooks = createPluginTestHost({ hookTimeoutMs: 15 });
		hooks.hooks.beforeArtifactCreate(
			() =>
				new Promise<never>(() => {
					/* never settles */
				}),
		);
		// A hanging hook is logged and skipped, not propagated — as in production.
		expect(await hooks.runBeforeArtifactCreate(candidate)).toEqual(candidate);

		const access = createPluginTestHost({ accessPolicyTimeoutMs: 15 });
		access.access.register({
			id: "slow",
			beforeAccess: () =>
				new Promise<never>(() => {
					/* never settles */
				}),
		});
		expect(await access.checkAccess({ userId: "u1", resource: "stream", action: "play" })).toMatchObject({
			allowed: false,
			code: "PLUGIN_ACCESS_UNAVAILABLE",
		});

		const events = createPluginTestHost({ eventHandlerTimeoutMs: 15 });
		events.events.on(
			"artifact.created",
			() =>
				new Promise<never>(() => {
					/* never settles */
				}),
		);
		await expect(
			events.emit("artifact.created", { mediaFileId: "mf-1", artifactId: "a-1", artifactType: "chapters" }),
		).resolves.toBeUndefined();
	});

	test("async event handlers are awaited and their failures stay isolated", async () => {
		const host = createPluginTestHost();
		let seen = false;
		host.events.on("artifact.created", async () => {
			await new Promise<void>((resolve) => {
				setTimeout(resolve, 5);
			});
			seen = true;
		});
		await host.emit("artifact.created", { mediaFileId: "mf-1", artifactId: "a-1", artifactType: "chapters" });
		expect(seen).toBe(true);

		const failing = createPluginTestHost();
		failing.events.on("artifact.created", async () => {
			await Promise.resolve();
			throw new Error("async handler exploded");
		});
		await expect(
			failing.emit("artifact.created", { mediaFileId: "mf-1", artifactId: "a-1", artifactType: "chapters" }),
		).resolves.toBeUndefined();
	});

	test("a hook may rename an artifact kind but not move or resize it", async () => {
		const host = hostWithMediaFile();
		host.hooks.beforeArtifactCreate(({ candidate: value }) => ({ ...value, kind: "waveform" }));
		const written = await host.artifacts.write({
			mediaFileId: "mf-1",
			kind: "chapters",
			contentType: "application/json",
			content: new Uint8Array([1, 2, 3, 4]),
		});
		expect(written.kind).toBe("waveform");
	});

	test("operation registrations record the operation and phase in order", () => {
		const host = createPluginTestHost();
		host.operations.before("search.query", () => undefined);
		host.operations.around("search.query", async (_input, next) => next());
		host.operations.after("search.query", () => undefined);

		expect(host.registeredOperations).toEqual([
			{ id: "search.query", phase: "before" },
			{ id: "search.query", phase: "around" },
			{ id: "search.query", phase: "after" },
		]);
	});

	test("a second operation handler from the test plugin in one phase is refused as a duplicate", () => {
		const host = createPluginTestHost();
		host.operations.before("search.query", () => undefined);

		expect(() => host.operations.before("search.query", () => undefined)).toThrow(
			expect.objectContaining({
				category: "conflict",
				code: "plugin.operation_duplicate",
				params: { operation: "search.query", phase: "before", plugin: "test-plugin" },
			}),
		);
		// The refused handler was not registered; another phase or operation still is.
		host.operations.after("search.query", () => undefined);
		host.operations.before("recommendations.rank", (input) => input);
		expect(host.registeredOperations).toEqual([
			{ id: "search.query", phase: "before" },
			{ id: "search.query", phase: "after" },
			{ id: "recommendations.rank", phase: "before" },
		]);
	});

	test("an unknown or inherited operation id refuses with plugin.operation_phase_unsupported instead of a TypeError", () => {
		const host = createPluginTestHost();
		for (const id of ["not-an-operation", "__proto__", "constructor", "toString"]) {
			expect(() => host.operations.before(id as never, () => undefined)).toThrow(
				expect.objectContaining({
					category: "validation",
					code: "plugin.operation_phase_unsupported",
					params: { operation: id, phase: "before" },
				}),
			);
		}
		expect(host.registeredOperations).toEqual([]);
	});

	test("registerOperationHandler refuses an unknown id before the capability check and leaves the tables untouched", () => {
		const tables: OperationHandlerTables = {};
		const registered: PluginOperationRegistration[] = [];
		let capabilityChecked = false;
		const attempt = (id: string) =>
			registerOperationHandler(
				tables,
				registered,
				() => {
					capabilityChecked = true;
				},
				id as never,
				{ phase: "before", handler: () => undefined },
			);
		for (const id of ["not-an-operation", "__proto__", "constructor", "toString"]) {
			expect(() => attempt(id)).toThrow(
				expect.objectContaining({
					category: "validation",
					code: "plugin.operation_phase_unsupported",
					params: { operation: id, phase: "before" },
				}),
			);
		}
		expect(capabilityChecked).toBe(false);
		expect(registered).toEqual([]);
		expect(Object.keys(tables)).toEqual([]);
	});

	test("runOperation refuses an unknown or inherited operation id instead of running the core call", async () => {
		const host = createPluginTestHost();
		let executions = 0;
		const execute = (input: unknown) => {
			executions += 1;

			return Promise.resolve(input);
		};
		const run = host.runOperation.bind(host) as unknown as (
			id: string,
			input: unknown,
			execute: (input: unknown) => Promise<unknown>,
		) => Promise<unknown>;
		for (const id of ["not-an-operation", "__proto__", "constructor", "toString"]) {
			await expect(run(id, {}, execute)).rejects.toMatchObject({
				category: "validation",
				code: "plugin.operation_phase_unsupported",
				params: { operation: id },
			});
		}
		expect(executions).toBe(0);

		// A catalogued id with no handlers still runs the core call directly.
		await expect(run("search.query", { q: "x" }, execute)).resolves.toEqual({ q: "x" });
		expect(executions).toBe(1);
	});

	test("one phase accepts sixteen plugins and refuses the seventeenth, after the duplicate check", () => {
		expect(PLUGIN_MAX_OPERATION_HANDLERS_PER_PHASE).toBe(16);
		const tables: OperationHandlerTables = {};
		const registered: PluginOperationRegistration[] = [];
		for (let index = 0; index < 16; index++) {
			registerOperationHandler(tables, registered, () => undefined, "search.query", {
				phase: "before",
				pluginId: `plugin-${index}`,
				handler: () => undefined,
			});
		}
		expect(registered).toHaveLength(16);

		// Duplicate wins over the cap, as in the production bus insert order.
		expect(() =>
			registerOperationHandler(tables, registered, () => undefined, "search.query", {
				phase: "before",
				pluginId: "plugin-0",
				handler: () => undefined,
			}),
		).toThrow(
			expect.objectContaining({
				category: "conflict",
				code: "plugin.operation_duplicate",
				params: { operation: "search.query", phase: "before", plugin: "plugin-0" },
			}),
		);
		expect(() =>
			registerOperationHandler(tables, registered, () => undefined, "search.query", {
				phase: "before",
				pluginId: "plugin-16",
				handler: () => undefined,
			}),
		).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.operation_limit",
				params: { operation: "search.query", phase: "before", max: 16 },
			}),
		);
		expect(registered).toHaveLength(16);

		// A different phase is unaffected by the full before phase.
		registerOperationHandler(tables, registered, () => undefined, "search.query", {
			phase: "around",
			pluginId: "plugin-16",
			handler: async (_input, next) => await next(),
		});
		expect(registered.at(-1)).toEqual({ id: "search.query", phase: "around" });
	});

	test("operation handlers run in priority order, with the production default of 100", async () => {
		const tables: OperationHandlerTables = {};
		const registered: PluginOperationRegistration[] = [];
		const append = (pluginId: string, suffix: string, priority?: number) =>
			registerOperationHandler(tables, registered, () => undefined, "recommendations.rank", {
				phase: "before",
				pluginId,
				...(priority === undefined ? {} : { priority }),
				handler: (input) => ({ ...input, items: [...input.items, { metadataId: suffix, score: 0 }] }),
			});
		append("plugin-late", "late", 20);
		append("plugin-early", "early", 10);
		append("plugin-default", "default");

		expect(tables["recommendations.rank"]?.before.map((entry) => entry.priority)).toEqual([10, 20, 100]);

		const result = await runOperation(
			tables,
			createPluginTestHost().logger,
			1000,
			"recommendations.rank",
			{ items: [] },
			async (input) => input,
		);

		expect(result.items.map((item) => item.metadataId)).toEqual(["early", "late", "default"]);
	});

	test("runOperation runs before, around and after handlers around the core call", async () => {
		const host = createPluginTestHost();
		host.operations.before("recommendations.rank", (input) => {
			expect(Object.isFrozen(input)).toBe(true);
			expect(Object.isFrozen(input.items)).toBe(true);

			return { ...input, items: input.items.map((item) => ({ ...item, score: item.score + 10 })) };
		});
		host.operations.around("recommendations.rank", async (_input, next) => {
			const output = await next();

			return { ...output, items: output.items.map((item) => ({ ...item, score: item.score + 1 })) };
		});
		host.operations.after("recommendations.rank", (_input, output) => ({ ...output, items: output.items.toReversed() }));

		let coreInput: unknown;
		const result = await host.runOperation(
			"recommendations.rank",
			{
				items: [
					{ metadataId: "a", score: 1 },
					{ metadataId: "b", score: 2 },
				],
			},
			(input) => {
				coreInput = input;

				return Promise.resolve(input);
			},
		);

		expect(coreInput).toEqual({
			items: [
				{ metadataId: "a", score: 11 },
				{ metadataId: "b", score: 12 },
			],
		});
		expect(result).toEqual({
			items: [
				{ metadataId: "b", score: 13 },
				{ metadataId: "a", score: 12 },
			],
		});
	});

	test("runOperation lets an around handler answer without the core call", async () => {
		const host = createPluginTestHost();
		host.operations.around("trending.rank", async () => ({ items: [{ metadataId: "canned", score: 0 }] }));

		let coreRan = false;
		const result = await host.runOperation("trending.rank", { items: [] }, (input) => {
			coreRan = true;

			return Promise.resolve(input);
		});

		expect(coreRan).toBe(false);
		expect(result).toEqual({ items: [{ metadataId: "canned", score: 0 }] });
	});

	test("runOperation propagates a handler rejection and isolates a throwing handler", async () => {
		const rejecting = createPluginTestHost();
		rejecting.operations.before("recommendations.rank", () => rejectPluginOperation("rankings are paused"));

		let coreRan = false;
		await expect(
			rejecting.runOperation("recommendations.rank", { items: [] }, (input) => {
				coreRan = true;

				return Promise.resolve(input);
			}),
		).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.operation_rejected",
			params: { operation: "recommendations.rank", phase: "before", plugin: "test-plugin" },
		});
		expect(coreRan).toBe(false);

		const throwing = createPluginTestHost();
		throwing.operations.before("recommendations.rank", () => {
			throw new Error("handler exploded");
		});
		const input = { items: [{ metadataId: "a", score: 1 }] };
		await expect(throwing.runOperation("recommendations.rank", input, async (value) => value)).resolves.toEqual(input);
	});

	test("declared capabilities permit their host methods and refuse the rest", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["storage"] });
		await host.storage.set("counter", 1);
		expect(await host.storage.get("counter")).toBe(1);

		await expect(host.markers.list("mf-1")).rejects.toBeInstanceOf(PluginTestHostError);
		await expect(host.markers.list("mf-1")).rejects.toMatchObject({
			category: "validation",
			code: "plugin.capability_undeclared",
			params: { capability: "markers" },
		});
		expect(() => host.operations.before("search.query", () => undefined)).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.capability_undeclared",
				params: { capability: "searchHooks" },
			}),
		);
	});

	test("a declared set names the capability each operation requires", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["eventHandler", "searchHooks"] });
		let seen = false;
		host.events.on("artifact.created", () => {
			seen = true;
		});
		await host.emit("artifact.created", { mediaFileId: "mf-1", artifactId: "a-1", artifactType: "chapters" });
		expect(seen).toBe(true);

		host.operations.after("search.query", () => undefined);
		expect(host.registeredOperations).toEqual([{ id: "search.query", phase: "after" }]);
	});

	test("discoveryHooks gates recommendation and trending registrations", () => {
		const host = createPluginTestHost({ declaredCapabilities: [] });
		expect(() => host.operations.before("recommendations.rank", () => undefined)).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.capability_undeclared",
				params: { capability: "discoveryHooks" },
			}),
		);

		const granted = createPluginTestHost({ declaredCapabilities: ["discoveryHooks"] });
		granted.operations.before("recommendations.rank", (input) => input);
		granted.operations.after("trending.rank", () => undefined);
		expect(granted.registeredOperations).toEqual([
			{ id: "recommendations.rank", phase: "before" },
			{ id: "trending.rank", phase: "after" },
		]);
	});

	test("metadata.list pages titles and requires metadataRead", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["metadataRead"] });
		host.setMetadataItem({ id: "md-1", type: "movie", title: "One", releaseDate: "2020-01-01", contentRating: null, externalIds: [] });
		host.setMetadataItem({ id: "md-2", type: "movie", title: "Two", releaseDate: "2021-01-01", contentRating: null, externalIds: [] });

		expect((await host.metadata.list({ limit: 1, offset: 1 })).map((item) => item.id)).toEqual(["md-2"]);

		const closed = createPluginTestHost({ declaredCapabilities: [] });
		await expect(closed.metadata.list({})).rejects.toMatchObject({
			category: "validation",
			code: "plugin.capability_undeclared",
			params: { capability: "metadataRead" },
		});
	});

	test("the shared plugin page bounds are the server catalog bounds", () => {
		expect(PLUGIN_METADATA_DEFAULT_LIMIT).toBe(50);
		expect(PLUGIN_METADATA_MAX_LIMIT).toBe(200);
		expect(PLUGIN_MEDIA_DEFAULT_LIMIT).toBe(10_000);
		expect(PLUGIN_MEDIA_MAX_LIMIT).toBe(10_000);
	});

	test("metadata.list applies the production page bounds: default 50, maximum 200, limit at least 1", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["metadataRead"] });
		for (let index = 0; index < 205; index += 1) {
			const id = `bulk-${String(index).padStart(3, "0")}`;
			host.setMetadataItem({ id, type: "movie", title: `Title ${id}`, releaseDate: "2020-01-01", contentRating: null, externalIds: [] });
		}

		const defaultPage = await host.metadata.list();
		expect(defaultPage).toHaveLength(50);
		expect(defaultPage[0]?.id).toBe("bulk-000");
		expect(defaultPage.at(-1)?.id).toBe("bulk-049");

		const capped = await host.metadata.list({ limit: 10_000 });
		expect(capped).toHaveLength(200);
		expect(capped.at(-1)?.id).toBe("bulk-199");

		expect(await host.metadata.list({ limit: Number.NaN })).toHaveLength(50);
		expect((await host.metadata.list({ limit: 0 })).map((item) => item.id)).toEqual(["bulk-000"]);

		const negativeOffset = await host.metadata.list({ offset: -3 });
		expect(negativeOffset).toHaveLength(50);
		expect(negativeOffset[0]?.id).toBe("bulk-000");

		expect((await host.metadata.list({ limit: 1.9, offset: 1.9 })).map((item) => item.id)).toEqual(["bulk-001"]);
	});

	test("history is absent without historyRead and reads only the supplied profile", async () => {
		const closed = createPluginTestHost({ declaredCapabilities: [] });
		expect(closed.history).toBeUndefined();

		const host = createPluginTestHost({ declaredCapabilities: ["historyRead"] });
		host.setHistoryEntries([
			{
				mediaFileId: "mf-1",
				metadataId: "md-1",
				profileId: "profile-1",
				watchedAt: "2026-01-02T00:00:00Z",
				position: 60,
				duration: 600,
				completed: true,
			},
			{
				mediaFileId: "mf-2",
				metadataId: "md-2",
				profileId: "profile-2",
				watchedAt: "2026-01-03T00:00:00Z",
				position: 30,
				duration: 300,
				completed: false,
			},
		]);

		host.setRequestProfile("profile-1");

		const history = host.history;
		if (!history) throw new Error("history capability was not created");
		expect((await history.read({ profileId: "profile-1" })).map((entry) => entry.metadataId)).toEqual(["md-1"]);
		expect(await history.stats({ profileId: "profile-1" })).toMatchObject({
			totalWatchTime: 60,
			completedCount: 1,
			topMetadataIds: [{ metadataId: "md-1", count: 1 }],
		});
	});

	test("an empty declared set refuses every capability while the no-arg host stays permissive", async () => {
		const closed = createPluginTestHost({ declaredCapabilities: [] });
		await expect(closed.storage.list()).rejects.toMatchObject({
			category: "validation",
			code: "plugin.capability_undeclared",
			params: { capability: "storage" },
		});

		const permissive = createPluginTestHost();
		await permissive.storage.set("open", true);
		expect(await permissive.storage.get("open")).toBe(true);
	});

	test("callRoute validates path params, query and body before running the handler", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "POST",
				path: "/items/:id",
				access: "user",
				params: t.Object({ id: t.String() }),
				query: t.Object({ flag: t.Literal("yes") }),
				body: t.Object({ count: t.Number() }),
				response: t.Object({ id: t.String(), count: t.Number() }),
				handler: ({ params, query, body }) => ok({ id: params.id, count: body.count + (query.flag === "yes" ? 1 : 0) }),
			}),
		);

		expect(
			await host.callRoute("POST", "/items/42", {
				params: { id: "42" },
				query: { flag: "yes" },
				body: { count: 2 },
				headers: { "x-test": "1" },
				user: { id: "u-1", role: "user" },
			}),
		).toEqual({ status: 200, headers: {}, body: { id: "42", count: 3 } });

		await expect(
			host.callRoute("POST", "/items/42", { query: { flag: "no" }, body: { count: 2 }, user: { id: "u-1", role: "user" } }),
		).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_request_invalid",
			params: { part: "query" },
		});
		await expect(
			host.callRoute("POST", "/items/42", { query: { flag: "yes" }, body: { count: "two" }, user: { id: "u-1", role: "user" } }),
		).rejects.toMatchObject({
			code: "plugin.route_request_invalid",
			params: { part: "body" },
		});
	});

	test("callRoute reports unknown routes and handlers that violate their response schema", async () => {
		const host = createPluginTestHost();
		await expect(host.callRoute("GET", "/missing")).rejects.toMatchObject({
			category: "not_found",
			code: "plugin.route_not_found",
			params: { method: "GET", path: "/missing" },
		});

		await host.routes.register(
			route({
				method: "GET",
				path: "/broken",
				access: "user",
				response: t.Object({ id: t.String() }),
				handler: () => ok({ id: 7 }),
			}),
		);
		await expect(host.callRoute("GET", "/broken", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_response_schema",
		});
	});

	test("deleteByKind removes only that kind and is gated by artifactsWrite", async () => {
		const host = hostWithMediaFile();
		const chapters = await host.artifacts.write({
			mediaFileId: "mf-1",
			kind: "chapters",
			contentType: "application/json",
			content: new Uint8Array([1]),
		});
		const waveform = await host.artifacts.write({
			mediaFileId: "mf-1",
			kind: "waveform",
			contentType: "application/json",
			content: new Uint8Array([2]),
		});

		expect(await host.artifacts.deleteByKind("mf-1", "chapters")).toBe(1);
		expect((await host.artifacts.list("mf-1")).map((artifact) => artifact.id)).toEqual([waveform.id]);
		expect(host.getArtifactContent(chapters.id)).toBeUndefined();
		expect(host.getArtifactContent(waveform.id)).toEqual(new Uint8Array([2]));
		expect(await host.artifacts.deleteByKind("mf-1", "chapters")).toBe(0);

		const gated = createPluginTestHost({ declaredCapabilities: ["artifactsRead"] });
		await expect(gated.artifacts.deleteByKind("mf-1", "chapters")).rejects.toMatchObject({
			category: "validation",
			code: "plugin.capability_undeclared",
			params: { capability: "artifactsWrite" },
		});
	});

	test("callRoute enforces route access without fabricating credentials", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/admin",
				access: "admin",
				handler: ({ user }) => ok({ id: user.id }),
			}),
		);
		await expect(host.callRoute("GET", "/admin")).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
			params: { access: "admin", method: "GET", path: "/admin" },
		});
		await expect(host.callRoute("GET", "/admin", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			code: "plugin.route_forbidden",
		});
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1" },
		});

		await host.routes.register(
			route({
				method: "GET",
				path: "/me",
				access: "user",
				handler: ({ headers }) => ok(headers),
			}),
		);
		// No user is invented: a user-access route refuses an anonymous call.
		await expect(host.callRoute("GET", "/me")).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
			params: { access: "user", method: "GET", path: "/me" },
		});
		expect(await host.callRoute("GET", "/me", { user: { id: "u-1", role: "user" } })).toEqual({ status: 200, headers: {}, body: {} });
		// Caller credentials never reach the handler; other headers pass through lower-cased, like production.
		expect(
			await host.callRoute("GET", "/me", {
				user: { id: "u-1", role: "user" },
				headers: { "X-Test": "1", Authorization: "Bearer caller-token", Cookie: "session=abc", "X-Api-Key": "key-1" },
			}),
		).toEqual({
			status: 200,
			headers: {},
			body: { "x-test": "1" },
		});
		// Two spellings of one header merge like production's `Headers`, instead of the last one winning.
		expect(
			await host.callRoute("GET", "/me", {
				user: { id: "u-1", role: "user" },
				headers: { "X-Test": "1", "x-test": "2", Authorization: "Bearer caller-token" },
			}),
		).toEqual({
			status: 200,
			headers: {},
			body: { "x-test": "1, 2" },
		});
		// A withheld credential is dropped before validation, like production: its value is never validated.
		expect(
			await host.callRoute("GET", "/me", {
				user: { id: "u-1", role: "user" },
				headers: { Authorization: "a\nb", "X-Ok": "1" },
			}),
		).toEqual({
			status: 200,
			headers: {},
			body: { "x-ok": "1" },
		});
		await expect(host.callRoute("GET", "/me", { user: { id: "u-1", role: "user" }, headers: { "": "v" } })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_request_invalid",
			params: { part: "headers" },
		});
		await expect(host.callRoute("GET", "/me", { user: { id: "", role: "user" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
		});
	});

	test("callRoute refuses a read-only API key on an admin route before the role check, like production", async () => {
		const host = createPluginTestHost();
		const handled: string[] = [];
		await host.routes.register(
			route({
				method: "GET",
				path: "/admin",
				access: "admin",
				handler: ({ user }) => {
					handled.push(user.id);

					return ok({ id: user.id });
				},
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/me",
				access: "user",
				handler: ({ user }) => {
					handled.push(user.id);

					return ok({ id: user.id });
				},
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/open",
				access: "public",
				handler: ({ user }) => {
					handled.push(user.id);

					return ok({ id: user.id });
				},
			}),
		);

		// A read-only key never acts as its creator-administrator, whatever the session role says.
		await expect(host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin", apiKeyScope: "read_only" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "api_key.read_only",
		});
		await expect(host.callRoute("GET", "/admin", { user: { id: "a-1", role: "user", apiKeyScope: "read_only" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "api_key.read_only",
		});
		// Authentication is still checked first: no id means no caller, read-only key or not.
		await expect(host.callRoute("GET", "/admin", { user: { id: "", role: "admin", apiKeyScope: "read_only" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
		});
		expect(handled).toEqual([]);
		// The read-only gate is admin-route-scoped: user and public routes are unaffected.
		expect(await host.callRoute("GET", "/me", { user: { id: "a-1", role: "admin", apiKeyScope: "read_only" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1" },
		});
		expect(await host.callRoute("GET", "/open", { user: { id: "a-1", role: "admin", apiKeyScope: "read_only" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "" },
		});
		// A full-scope key on an admin caller passes, and the handler never sees the test-only facts.
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin", apiKeyScope: "full", storedRole: "user" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1" },
		});
	});

	test("callRoute falls back to the stored role when the session role is not admin, like production", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/admin",
				access: "admin",
				handler: ({ user }) => ok({ id: user.id, role: user.role }),
			}),
		);

		// No session role at all: the stored role admits the caller, and the handler sees production's
		// defaulted `user` role, never the stored one.
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", storedRole: "admin" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1", role: "user" },
		});
		// A non-admin session role still falls back to a stored admin role.
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", role: "user", storedRole: "admin" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1", role: "user" },
		});
		await expect(host.callRoute("GET", "/admin", { user: { id: "u-1", role: "user", storedRole: "user" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
			params: { access: "admin", method: "GET", path: "/admin" },
		});
		await expect(host.callRoute("GET", "/admin", { user: { id: "u-1" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
		});
		// A session admin role admits even when the stored role is not admin.
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin", storedRole: "user" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1", role: "admin" },
		});
	});

	test("callRoute refuses an admin-profile-restricted caller on an admin route, like production", async () => {
		const host = createPluginTestHost({
			isAdminProfileRestricted: async (profileId) => profileId === "locked",
		});
		const handled: string[] = [];
		await host.routes.register(
			route({
				method: "GET",
				path: "/admin",
				access: "admin",
				handler: ({ user }) => {
					handled.push(user.id);

					return ok({ id: user.id });
				},
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/me",
				access: "user",
				handler: ({ user }) => {
					handled.push(user.id);

					return ok({ id: user.id });
				},
			}),
		);

		await expect(host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin", profileId: "locked" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "auth.admin_profile_restricted",
		});
		// The role gate runs first: a non-admin on a restricted profile is a plain route refusal.
		await expect(host.callRoute("GET", "/admin", { user: { id: "u-1", role: "user", profileId: "locked" } })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.route_forbidden",
		});
		// The read-only gate runs before the profile check too.
		await expect(
			host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin", profileId: "locked", apiKeyScope: "read_only" } }),
		).rejects.toMatchObject({
			category: "forbidden",
			code: "api_key.read_only",
		});
		expect(handled).toEqual([]);
		// Unrestricted profiles (including no active profile) pass, on admin and user routes alike.
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin", profileId: "open" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1" },
		});
		expect(await host.callRoute("GET", "/admin", { user: { id: "a-1", role: "admin" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1" },
		});
		expect(await host.callRoute("GET", "/me", { user: { id: "a-1", role: "admin", profileId: "locked" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "a-1" },
		});
	});

	test("callRoute drops the response headers production never sends", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/me",
				access: "user",
				handler: () => ok({}, { headers: { "Set-Cookie": "a=b", "Content-Length": "999", "X-Ok": "1" } }),
			}),
		);

		expect(await host.callRoute("GET", "/me", { user: { id: "u-1", role: "user" } })).toEqual({
			status: 200,
			headers: { "x-ok": "1" },
			body: {},
		});
	});

	test("callRoute drops a withheld response header without validating its value", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/me",
				access: "user",
				handler: () => ok({}, { headers: { "Set-Cookie": "a\nb", "X-Ok": "1" } }),
			}),
		);

		expect(await host.callRoute("GET", "/me", { user: { id: "u-1", role: "user" } })).toEqual({
			status: 200,
			headers: { "x-ok": "1" },
			body: {},
		});
	});

	test("callRoute normalizes the surviving response headers through Headers, like production", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/merged",
				access: "user",
				handler: () => ok({}, { headers: { "X-Ok": "1", "x-ok": "2", "X-Padded": "  spaced  ", "Set-Cookie": "a=b" } }),
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/bad-name",
				access: "user",
				handler: () => ok({}, { headers: { "Bad Name": "v" } }),
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/bad-value",
				access: "user",
				handler: () => ok({}, { headers: { "x-ok": "a\nb" } }),
			}),
		);
		// A padded name is not a withheld match (the production filter does not trim), so validation still refuses it.
		await host.routes.register(
			route({
				method: "GET",
				path: "/padded-withheld",
				access: "user",
				handler: () => ok({}, { headers: { " Set-Cookie ": "a=b" } }),
			}),
		);

		expect(await host.callRoute("GET", "/merged", { user: { id: "u-1", role: "user" } })).toEqual({
			status: 200,
			headers: { "x-ok": "1, 2", "x-padded": "spaced" },
			body: {},
		});
		await expect(host.callRoute("GET", "/bad-name", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_response_invalid",
		});
		await expect(host.callRoute("GET", "/bad-value", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_response_invalid",
		});
		await expect(host.callRoute("GET", "/padded-withheld", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_response_invalid",
		});
	});

	test("registering a conflicting route is refused, whatever the parameter names", async () => {
		const host = createPluginTestHost();
		await host.routes.register(route({ method: "GET", path: "/items/:id", access: "user", handler: () => ok(null) }));

		// Same shape under a different parameter name is the same route.
		expect(() => host.routes.register(route({ method: "GET", path: "/items/:name", access: "user", handler: () => ok(null) }))).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.route_conflict",
				params: { method: "GET", path: "/items/:name" },
			}),
		);
		// A literal under a parameter position would also match the same requests.
		expect(() => host.routes.register(route({ method: "GET", path: "/items/new", access: "user", handler: () => ok(null) }))).toThrow(
			expect.objectContaining({ code: "plugin.route_conflict" }),
		);
		// Another method or another depth can still be registered.
		await host.routes.register(route({ method: "POST", path: "/items/:id", access: "user", handler: () => ok(null) }));
		await host.routes.register(route({ method: "GET", path: "/items/:id/extra", access: "user", handler: () => ok(null) }));
		expect(host.registeredRoutes.map((registered) => `${registered.method} ${registered.path}`)).toEqual([
			"GET /items/:id",
			"POST /items/:id",
			"GET /items/:id/extra",
		]);
	});

	test("registering a malformed route refuses with the production codes, before any conflict", async () => {
		const host = createPluginTestHost();
		const handler = () => ok(null);

		expect(() => host.routes.register({ method: "FETCH", path: "/items", access: "user", handler } as unknown as PluginHttpRoute)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.route_method_unsupported" }),
		);
		expect(() => host.routes.register({ method: "GET", path: "/items", access: "owner", handler } as unknown as PluginHttpRoute)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.route_access_invalid" }),
		);
		// A route without a declared access level registers nothing, like production.
		expect(() => host.routes.register({ method: "GET", path: "/items", handler } as unknown as PluginHttpRoute)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.route_access_invalid" }),
		);
		expect(host.registeredRoutes).toEqual([]);
		expect(() => host.routes.register({ method: "GET", path: "/items", access: "user" } as unknown as PluginHttpRoute)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.route_handler_missing" }),
		);

		for (const path of ["items", "/items/", "/items/:", "/items/:id/:id", "/items/bad segment", "/items/:1bad"]) {
			expect(() => host.routes.register(route({ method: "GET", path, access: "user", handler }))).toThrow(
				expect.objectContaining({ category: "validation", code: "plugin.route_path_invalid" }),
			);
		}

		// The root path is well-formed, as in production.
		await host.routes.register(route({ method: "GET", path: "/", access: "user", handler }));

		// Validation runs before the conflict check, as in the production
		// registry: "items" would conflict with the registered "/items"
		// shape, but its missing slash refuses first.
		await host.routes.register(route({ method: "GET", path: "/items", access: "user", handler }));
		expect(() => host.routes.register(route({ method: "GET", path: "items", access: "user", handler }))).toThrow(
			expect.objectContaining({ code: "plugin.route_path_invalid" }),
		);
		expect(host.registeredRoutes.map((registered) => `${registered.method} ${registered.path}`)).toEqual(["GET /", "GET /items"]);
	});

	test("registering the exact same route twice refuses as a duplicate, not a conflict", async () => {
		const host = createPluginTestHost();
		const handler = () => ok(null);
		await host.routes.register(route({ method: "GET", path: "/items/:id", access: "user", handler }));

		expect(() => host.routes.register(route({ method: "GET", path: "/items/:id", access: "user", handler }))).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.route_duplicate",
				params: { method: "GET", path: "/items/:id" },
			}),
		);
		expect(host.registeredRoutes.map((registered) => `${registered.method} ${registered.path}`)).toEqual(["GET /items/:id"]);
		// The same path under another method is a different route.
		await host.routes.register(route({ method: "POST", path: "/items/:id", access: "user", handler }));
	});

	test("route registration refuses access before method and before the duplicate check", async () => {
		const host = createPluginTestHost();
		const handler = () => ok(null);
		await host.routes.register(route({ method: "GET", path: "/items", access: "user", handler }));

		// A route failing both the access and method gates refuses on access first, as in the production scope.
		expect(() => host.routes.register({ method: "FETCH", path: "/other", access: "owner", handler } as unknown as PluginHttpRoute)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.route_access_invalid" }),
		);
		// Access also wins over the exact-duplicate check on an already-registered path.
		expect(() => host.routes.register({ method: "GET", path: "/items", access: "owner", handler } as unknown as PluginHttpRoute)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.route_access_invalid" }),
		);
		expect(host.registeredRoutes.map((registered) => `${registered.method} ${registered.path}`)).toEqual(["GET /items"]);
	});

	test("at the route cap a duplicate wins over the limit, and the limit wins over grammar and conflict", async () => {
		const host = createPluginTestHost();
		const handler = () => ok(null);
		for (let index = 0; index < 64; index++)
			await host.routes.register(route({ method: "GET", path: `/r/${index}`, access: "user", handler }));

		// The exact duplicate is refused before the limit, as in the production scope gate.
		expect(() => host.routes.register(route({ method: "GET", path: "/r/0", access: "user", handler }))).toThrow(
			expect.objectContaining({ code: "plugin.route_duplicate" }),
		);
		// A malformed path is refused by the limit, not by the path grammar.
		expect(() => host.routes.register(route({ method: "GET", path: "no-slash", access: "user", handler }))).toThrow(
			expect.objectContaining({ code: "plugin.registration_limit.routes", params: { limit: 64 } }),
		);
		// A conflicting well-formed path is refused by the limit, not as a conflict.
		expect(() => host.routes.register(route({ method: "GET", path: "/r/:id", access: "user", handler }))).toThrow(
			expect.objectContaining({ code: "plugin.registration_limit.routes", params: { limit: 64 } }),
		);
	});

	test("route paths with unicode or percent signs refuse with plugin.route_path_invalid", () => {
		const host = createPluginTestHost();
		const handler = () => ok(null);

		for (const path of ["/items/café", "/items/%20", "/items/:café"]) {
			expect(() => host.routes.register(route({ method: "GET", path, access: "user", handler }))).toThrow(
				expect.objectContaining({ category: "validation", code: "plugin.route_path_invalid" }),
			);
		}
		expect(host.registeredRoutes).toEqual([]);
	});

	test("the test host accepts exactly the SDK plugin HTTP methods", async () => {
		const host = createPluginTestHost();
		for (const method of PLUGIN_HTTP_METHODS) {
			await host.routes.register(route({ method, path: `/${method.toLowerCase()}`, access: "user", handler: () => ok(null) }));
		}

		expect(host.registeredRoutes.map((registered) => registered.method)).toEqual([...PLUGIN_HTTP_METHODS]);
		const handler = () => ok(null);
		for (const method of ["HEAD", "OPTIONS", "TRACE"]) {
			expect(() => host.routes.register({ method, path: "/x", access: "user", handler } as unknown as PluginHttpRoute)).toThrow(
				expect.objectContaining({ category: "validation", code: "plugin.route_method_unsupported" }),
			);
		}
	});

	test("a route handler that never settles times out at the routeTimeoutMs host option", async () => {
		const host = createPluginTestHost({ routeTimeoutMs: 15 });
		await host.routes.register(
			route({
				method: "GET",
				path: "/hanging",
				access: "user",
				handler: () =>
					new Promise<PluginHttpResponse>(() => {
						/* never settles */
					}),
			}),
		);

		await expect(host.callRoute("GET", "/hanging", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			category: "internal",
			code: "plugin.timeout",
		});
	});

	test("public routes need the public capability and receive anonymous identity with raw bytes", async () => {
		const gated = createPluginTestHost({ declaredCapabilities: ["httpRoute"] });
		expect(() => gated.routes.register(route({ method: "POST", path: "/hook", access: "public", handler: () => ok(null) }))).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.capability_undeclared",
				params: { capability: "httpPublicRoute" },
			}),
		);

		const host = createPluginTestHost({ declaredCapabilities: ["httpPublicRoute"] });
		let seen: { rawBody?: Uint8Array | undefined; isPublic: boolean; user: { id: string; role: string } } | undefined;
		await host.routes.register(
			route({
				method: "POST",
				path: "/hook",
				access: "public",
				handler: (request) => {
					seen = { rawBody: request.rawBody, isPublic: request.isPublic, user: request.user };

					return ok(null);
				},
			}),
		);

		await host.callRoute("POST", "/hook", { rawBody: new Uint8Array([1, 2, 3]), user: { id: "u-1", role: "admin" } });

		expect(seen).toEqual({ rawBody: new Uint8Array([1, 2, 3]), isPublic: true, user: { id: "", role: "public" } });
	});

	test("runJob passes a production-shaped context and returns the handler result", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({
			name: "sync",
			handler: async (context) => {
				await context.updateProgress(50);

				return { name: context.name, data: context.data, attempt: context.attempt, operationId: context.operationId };
			},
		});

		expect(await host.runJob("sync", { ids: [1, 2] })).toMatchObject({ name: "sync", data: { ids: [1, 2] }, attempt: 1 });
		expect(host.jobProgress).toEqual([{ name: "sync", taskId: "test-job-1", percent: 50 }]);
		expect(await host.runJob("sync", { ids: [3] }, { operationId: "op-1" })).toMatchObject({ operationId: "op-1" });
		await expect(host.runJob("missing", null)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.job_not_registered",
			params: { job: "missing" },
		});
	});

	test("runJob surfaces a handler failure unchanged", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({
			name: "broken",
			handler: () => {
				throw new TestJobError("job failed");
			},
		});

		await expect(host.runJob("broken", null)).rejects.toMatchObject({ code: "job.broken" });
	});

	test("enqueue refuses a job that was never registered, singly or in a batch", async () => {
		const host = createPluginTestHost();

		await expect(host.jobs.enqueue("ghost", {})).rejects.toMatchObject({
			category: "validation",
			code: "plugin.job_not_registered",
			params: { job: "ghost" },
		});
		await expect(host.jobs.enqueueMany("ghost", [{ data: {} }])).rejects.toMatchObject({
			category: "validation",
			code: "plugin.job_not_registered",
			params: { job: "ghost" },
		});
		expect(host.enqueuedJobs).toEqual([]);
	});

	test("enqueue stores the JSON copy of the data, immune to later mutation by the caller", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({ name: "sync", handler: async () => undefined });
		const data = { ids: [1] };

		await host.jobs.enqueue("sync", data);
		data.ids.push(2);

		expect(host.enqueuedJobs).toHaveLength(1);
		expect(host.enqueuedJobs[0]?.data).toEqual({ ids: [1] });
	});

	test("enqueue refuses data JSON cannot carry", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({ name: "sync", handler: async () => undefined });
		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;

		await expect(host.jobs.enqueue("sync", cyclic)).rejects.toMatchObject({ code: "plugin.job_data_invalid" });
		await expect(host.jobs.enqueue("sync", { run: () => 1 })).rejects.toMatchObject({ code: "plugin.job_data_invalid" });
		expect(host.enqueuedJobs).toEqual([]);
	});

	test("runJob hands the handler the serialized copy, not the caller's object", async () => {
		const host = createPluginTestHost();
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		await host.jobs.register({
			name: "sync",
			handler: async (context) => {
				await gate;

				return context.data;
			},
		});
		const data = { ids: [1] };

		const pending = host.runJob("sync", data);
		data.ids.push(2);
		release();

		await expect(pending).resolves.toEqual({ ids: [1] });
	});

	test("job definitions clamp timeoutMs to the shared 24h cap and one-ms floor", async () => {
		expect(PLUGIN_MAX_JOB_TIMEOUT_MS).toBe(86_400_000);
		const host = createPluginTestHost();
		await host.jobs.register({ name: "capped", options: { timeoutMs: 25 * 60 * 60 * 1000 }, handler: async () => "ok" });
		await host.jobs.register({ name: "floored", options: { timeoutMs: 0.5 }, handler: async () => "ok" });
		await host.jobs.register({ name: "nonfinite", options: { timeoutMs: Number.NaN }, handler: async () => "ok" });
		await host.jobs.register({ name: "negative", options: { timeoutMs: -10 }, handler: async () => "ok" });

		expect(host.registeredJobs[0]?.options?.timeoutMs).toBe(86_400_000);
		expect(host.registeredJobs[1]?.options?.timeoutMs).toBe(1);
		expect(host.registeredJobs[2]?.options).not.toHaveProperty("timeoutMs");
		expect(host.registeredJobs[3]?.options?.timeoutMs).toBe(1);
	});

	test("a job timeout below the server floor expires after one millisecond instead of the host budget", async () => {
		const host = createPluginTestHost({ jobTimeoutMs: 200 });
		await host.jobs.register({
			name: "tiny",
			options: { timeoutMs: 0 },
			handler: () =>
				new Promise<never>(() => {
					// Intentionally never settles: the timeout must fire at the clamped one-ms floor.
				}),
		});

		const error = await host.runJob("tiny", null).then(
			() => null,
			(caught: unknown) => caught,
		);
		expect(error).toBeInstanceOf(PluginTestHostError);
		expect(error instanceof PluginTestHostError ? error.message : null).toBe('Plugin job "tiny" timed out after 1ms');
	});

	test("a hanging job is aborted at the configured timeout", async () => {
		const host = createPluginTestHost({ jobTimeoutMs: 25 });
		let seenSignal: AbortSignal | undefined;
		await host.jobs.register({
			name: "hang",
			handler: ({ signal }) => {
				seenSignal = signal;

				return new Promise<never>(() => {
					// Intentionally never settles: the job hangs until its timeout.
				});
			},
		});

		await expect(host.runJob("hang", null)).rejects.toMatchObject({
			category: "internal",
			code: "plugin.job_timeout",
			params: { job: "hang" },
		});
		expect(seenSignal?.aborted).toBe(true);
	});

	test("a hand-built job context must state its progress reporter", () => {
		// Every host always sets it, so the definition must not compile without one.
		const incomplete = {
			taskId: "test-job-1",
			name: "sync",
			data: null,
			attempt: 1,
			signal: new AbortController().signal,
			logger: createPluginTestHost().logger,
		};
		// @ts-expect-error updateProgress is required on every job context
		const context: PluginJobContext = incomplete;

		expect(context.updateProgress).toBeUndefined();
	});

	test("updateProgress refuses a percent outside 0-100", async () => {
		const host = createPluginTestHost();
		for (const [name, percent] of [
			["negative", -1],
			["over", 101],
			["nan", Number.NaN],
		] as const) {
			await host.jobs.register({
				name,
				handler: async ({ updateProgress }) => {
					await updateProgress(percent);
				},
			});

			await expect(host.runJob(name, null)).rejects.toMatchObject({ code: "plugin.job_progress_invalid" });
		}
		expect(host.jobProgress).toEqual([]);
	});

	test("runTask runs a registered scheduled task", async () => {
		const host = createPluginTestHost();
		await host.tasks.register({ id: "nightly", name: "Nightly", description: "Nightly refresh", run: async () => "refreshed" });

		expect(await host.runTask("nightly")).toBe("refreshed");
		await expect(host.runTask("missing")).rejects.toMatchObject({
			category: "not_found",
			code: "plugin.task_not_found",
			params: { task: "missing" },
		});
	});

	test("a hanging scheduled task times out at the job budget instead of hanging the test", async () => {
		const host = createPluginTestHost({ jobTimeoutMs: 25 });
		await host.tasks.register({
			id: "hang",
			name: "Hang",
			description: "Never settles",
			run: () =>
				new Promise<never>(() => {
					// Intentionally never settles: the task hangs until its timeout.
				}),
		});

		await expect(host.runTask("hang")).rejects.toMatchObject({
			category: "internal",
			code: "plugin.job_timeout",
			params: { task: "hang" },
		});
	});

	test("realtime calls are captured with production-shaped names, payload and target", () => {
		const host = createPluginTestHost();
		host.realtime.broadcast("ping", { n: 1 });
		host.realtime.sendToUser("u-1", "dm", { text: "hi" });
		host.realtime.sendToProfile("p-1", "profile", 7);
		host.realtime.sendToSession("s-1", "session", null);

		expect(host.realtimeBroadcasts).toEqual([{ type: "plugin:test-plugin:ping", rawType: "ping", payload: { n: 1 } }]);
		expect(host.realtimeToUsers).toEqual([{ target: "u-1", type: "plugin:test-plugin:dm", rawType: "dm", payload: { text: "hi" } }]);
		expect(host.realtimeToProfiles).toEqual([{ target: "p-1", type: "plugin:test-plugin:profile", rawType: "profile", payload: 7 }]);
		expect(host.realtimeToSessions).toEqual([{ target: "s-1", type: "plugin:test-plugin:session", rawType: "session", payload: null }]);
	});

	test("room sends are recorded on the fixed wire type and target only current members", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });
		const room = host.realtime.rooms.open("watch-1", { metadata: { mediaFileId: "mf-1" } });
		room.addMember({ userId: "u-1", profileId: "p-1" });
		room.addMember({ userId: "u-2" });
		room.removeMember("u-2");
		host.setRoomMemberOnline("u-1", true);

		room.send("play", { position: 12 });

		expect(host.realtimeRoomSends).toEqual([
			{
				type: "plugin:test-plugin:room",
				payload: { roomId: "watch-1", type: "play", data: { position: 12 } },
				targets: ["u-1"],
			},
		]);
		expect(room.members()).toEqual([{ userId: "u-1", profileId: "p-1", joinedAt: expect.any(String), online: true }]);
	});

	test("opening a room twice is idempotent and close removes it", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });
		const first = host.realtime.rooms.open("watch-1", { maxMembers: 4 });
		expect(host.realtime.rooms.open("watch-1", { maxMembers: 4 })).toBe(first);
		expect(() => host.realtime.rooms.open("watch-1", { maxMembers: 8 })).toThrow(
			expect.objectContaining({ category: "conflict", code: "plugin.room.options_conflict" }),
		);
		expect(host.realtime.rooms.list().map((room) => room.id)).toEqual(["watch-1"]);

		first.close("finished");

		expect(host.realtime.rooms.get("watch-1")).toBeUndefined();
		expect(host.realtime.rooms.list()).toEqual([]);
		expect(host.realtimeRoomClosures).toEqual([{ roomId: "watch-1", reason: "finished" }]);
	});

	test("room opens refuse invalid member bounds, cyclic options and a full registry", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });

		for (const maxMembers of [0, 65, 1.5]) {
			expect(() => host.realtime.rooms.open(`room-${maxMembers}`, { maxMembers })).toThrow(
				expect.objectContaining({ category: "validation", code: "plugin.room.max_members_invalid", params: { maxMembers } }),
			);
		}

		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;
		expect(() => host.realtime.rooms.open("cyclic", { metadata: cyclic })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.room.invalid_options" }),
		);

		for (let index = 0; index < 64; index++) host.realtime.rooms.open(`room-${index}`);
		expect(() => host.realtime.rooms.open("one-too-many")).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.room.limit_reached",
				params: { pluginId: "test-plugin", limit: 64 },
			}),
		);
	});

	test("a full room refuses new members but not members it already has", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });
		const room = host.realtime.rooms.open("watch-1", { maxMembers: 2 });
		room.addMember({ userId: "u-1" });
		room.addMember({ userId: "u-2" });

		room.addMember({ userId: "u-1" });
		expect(() => room.addMember({ userId: "u-3" })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.room.member_limit", params: { roomId: "watch-1", limit: 2 } }),
		);
		expect(room.members().map((member) => member.userId)).toEqual(["u-1", "u-2"]);
	});

	test("a closed room answers with the production room_closed code", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });
		const room = host.realtime.rooms.open("watch-1");
		room.close("finished");

		expect(() => room.send("play", { position: 1 })).toThrow(
			expect.objectContaining({
				category: "not_found",
				code: "plugin.room_closed",
				params: { pluginId: "test-plugin", roomId: "watch-1" },
			}),
		);
		expect(() => room.addMember({ userId: "u-1" })).toThrow(expect.objectContaining({ code: "plugin.room_closed" }));
	});

	test("room sends are serialized once: bad, oversized and too-frequent messages are refused", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"], now: () => 1_000_000 });
		const room = host.realtime.rooms.open("watch-1");
		room.addMember({ userId: "u-1" });

		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;
		expect(() => room.send("play", cyclic)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.room.invalid_message" }),
		);
		expect(() => room.send("play", undefined)).toThrow(expect.objectContaining({ code: "plugin.room.invalid_message" }));
		expect(() => room.send("play", { text: "x".repeat(33 * 1024) })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.room.message_too_large", params: { limit: 32 * 1024 } }),
		);

		for (let index = 0; index < 120; index++) room.send("play", { index });
		expect(() => room.send("play", { index: 120 })).toThrow(
			expect.objectContaining({ category: "too_many_requests", code: "plugin.room.rate_limited", params: { limit: 120 } }),
		);
		expect(host.realtimeRoomSends).toHaveLength(120);
	});

	test("a captured room payload is a copy, immune to later mutation of the sent object", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });
		const room = host.realtime.rooms.open("watch-1");
		const data = { position: 1, nested: { playing: true } };

		room.send("play", data);
		data.position = 99;
		data.nested.playing = false;

		expect(host.realtimeRoomSends[0]?.payload.data).toEqual({ position: 1, nested: { playing: true } });
	});

	test("a captured room payload matches the wire form: function fields drop and dates become strings", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"] });
		const room = host.realtime.rooms.open("watch-1");

		room.send("play", { when: new Date("2026-12-13T10:00:00.000Z"), callback: () => 1, position: 3, missing: undefined });

		expect(host.realtimeRoomSends[0]?.payload.data).toEqual({ when: "2026-12-13T10:00:00.000Z", position: 3 });
	});

	test("rooms expire after twelve idle hours; activity slides the expiry", () => {
		const hour = 60 * 60 * 1000;
		let current = 1_000_000;
		const host = createPluginTestHost({ declaredCapabilities: ["realtimeRooms"], now: () => current });
		const room = host.realtime.rooms.open("watch-1");
		room.addMember({ userId: "u-1" });

		current += 11 * hour;
		room.send("play", { position: 1 });
		current += 11 * hour;
		expect(host.realtime.rooms.get("watch-1")).toBe(room);
		current += hour;
		expect(host.realtime.rooms.get("watch-1")).toBeUndefined();
		expect(host.realtime.rooms.list()).toEqual([]);
		expect(() => room.send("play", { position: 2 })).toThrow(expect.objectContaining({ code: "plugin.room_closed" }));
	});

	test("room methods require the realtimeRooms capability", () => {
		const host = createPluginTestHost({ declaredCapabilities: ["eventHandler"] });

		expect(() => host.realtime.rooms.open("watch-1")).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.capability_undeclared" }),
		);
		expect(host.realtimeRoomSends).toEqual([]);
	});

	test("optional slots appear only when declared and unsafe writes stay unsupported", async () => {
		const closed = createPluginTestHost({ declaredCapabilities: [] });
		expect(closed.mediaWrite).toBeUndefined();
		expect(closed.authProviders).toBeUndefined();
		expect(closed.playback).toBeUndefined();

		const open = createPluginTestHost({
			declaredCapabilities: ["mediaWrite", "metadataWrite", "authProvider", "playbackAuthorize"],
		});
		await expect(open.mediaWrite?.rename("mf-1", "movie.mkv")).rejects.toMatchObject({
			category: "internal",
			code: "plugin.test_host_unsupported",
			params: { capability: "mediaWrite" },
		});
		await expect(open.metadataWrite?.setTags("md-1", ["tag"])).rejects.toMatchObject({
			code: "plugin.test_host_unsupported",
			params: { capability: "metadataWrite" },
		});

		await open.authProviders?.register({ id: "ldap", displayName: "LDAP", authenticate: async () => null });
		expect(open.registeredAuthProviders.map((provider) => provider.id)).toEqual(["ldap"]);

		expect(await open.playback?.authorize({ sessionId: "s-1", mediaFileId: "mf-1", profileId: "p-1", userId: "u-1" })).toEqual({
			allowed: true,
		});
		expect(await open.playback?.terminate("s-1", "plugin stop")).toBe(false);
		expect(open.playbackAuthorizations).toEqual([{ sessionId: "s-1", allowed: true }]);
		expect(open.playbackTerminations).toEqual([{ sessionId: "s-1", reason: "plugin stop" }]);
	});

	test("programmed playback outcomes deny authorization and terminate on demand", async () => {
		const host = createPluginTestHost({
			declaredCapabilities: ["playbackAuthorize"],
			playback: {
				authorize: async (context) =>
					context.profileId === "blocked-profile" ? { allowed: false, code: "plugin.playback_denied" } : { allowed: true },
				terminateResults: [true, false],
			},
		});

		expect(await host.playback?.authorize({ sessionId: "s-1", mediaFileId: "mf-1", profileId: "blocked-profile", userId: "u-1" })).toEqual({
			allowed: false,
			code: "plugin.playback_denied",
		});
		expect(await host.playback?.authorize({ sessionId: "s-2", mediaFileId: "mf-1", profileId: "p-1", userId: "u-1" })).toEqual({
			allowed: true,
		});
		expect(host.playbackAuthorizations).toEqual([
			{ sessionId: "s-1", allowed: false },
			{ sessionId: "s-2", allowed: true },
		]);

		expect(await host.playback?.terminate("s-1", "rights expired")).toBe(true);
		expect(await host.playback?.terminate("s-2")).toBe(false);
		// Exhausted queue falls back to the default no-termination answer.
		expect(await host.playback?.terminate("s-3")).toBe(false);
		expect(host.playbackTerminations).toEqual([
			{ sessionId: "s-1", reason: "rights expired" },
			{ sessionId: "s-2", reason: undefined },
			{ sessionId: "s-3", reason: undefined },
		]);
	});

	test("a throwing, rejecting or slow programmed playback authorizer is denied as unavailable, like production", async () => {
		const unavailable = { allowed: false, code: "PLUGIN_AUTHORIZE_UNAVAILABLE" };
		const host = createPluginTestHost({
			declaredCapabilities: ["playbackAuthorize"],
			accessPolicyTimeoutMs: 15,
			playback: {
				authorize: (context) => {
					if (context.sessionId === "s-throw") throw new Error("authorizer crashed");
					if (context.sessionId === "s-reject") return Promise.reject(new Error("authorizer crashed"));
					if (context.sessionId === "s-hang")
						return new Promise<never>(() => {
							/* never settles */
						});
					return Promise.resolve({ allowed: true });
				},
			},
		});
		const authorize = (sessionId: string) => host.playback?.authorize({ sessionId, mediaFileId: "mf-1", profileId: "p-1", userId: "u-1" });

		expect(await authorize("s-throw")).toEqual(unavailable);
		expect(await authorize("s-reject")).toEqual(unavailable);
		expect(await authorize("s-hang")).toEqual(unavailable);
		expect(await authorize("s-ok")).toEqual({ allowed: true });
		expect(host.playbackAuthorizations).toEqual([
			{ sessionId: "s-throw", allowed: false },
			{ sessionId: "s-reject", allowed: false },
			{ sessionId: "s-hang", allowed: false },
			{ sessionId: "s-ok", allowed: true },
		]);

		// The capability gate is the host's, not the authorizer's: an ungranted
		// call still refuses instead of reading as an authorizer failure.
		const ungranted = createPluginTestHost({
			capabilities: { declared: ["playbackAuthorize"], granted: [] },
			playback: { authorize: async () => ({ allowed: true }) },
		});
		await expect(
			ungranted.playback?.authorize({ sessionId: "s-1", mediaFileId: "mf-1", profileId: "p-1", userId: "u-1" }),
		).rejects.toMatchObject({ code: "plugin.capability_not_granted" });
		expect(ungranted.playbackAuthorizations).toEqual([]);
	});

	test("a programmed playback authorizer runs without the bound request context, like production", async () => {
		const seen: unknown[] = [];
		const codeOf = (error: unknown): unknown => (typeof error === "object" && error !== null && "code" in error ? error.code : undefined);
		// The programmed authorizer is set on the options object after the host
		// exists, so it can read through the extracted history capability; the
		// host reads `authorize` per call, like production's delegate.
		const playback: PluginTestHostPlaybackOptions = {};
		const host = createPluginTestHost({ declaredCapabilities: ["playbackAuthorize", "historyRead", "httpRoute"], playback });
		const history = host.history;
		if (!history) throw new Error("history capability was not created");

		playback.authorize = async () => {
			try {
				await history.read({});
				seen.push("read-ok");
			} catch (error) {
				seen.push(codeOf(error));
			}

			return { allowed: true };
		};

		host.setHistoryEntries([
			{
				mediaFileId: "mf-1",
				metadataId: "md-1",
				profileId: "profile-1",
				watchedAt: "2026-01-01T00:00:00Z",
				position: 5,
				duration: 10,
				completed: false,
			},
		]);
		await host.routes.register(
			route({
				method: "GET",
				path: "/check",
				access: "user",
				handler: async () => {
					const before = seen.length;
					await host.playback?.authorize({ sessionId: "s-route", mediaFileId: "mf-1", profileId: "profile-1", userId: "u-1" });

					return ok({ suspended: seen.slice(before), watched: (await history.read({})).length });
				},
			}),
		);

		// Directly: the manually bound context is suspended inside the authorizer
		// and restored afterwards.
		host.setRequestContext({ profileId: "profile-1", user: { id: "u-1", role: "user" } });
		expect(await host.playback?.authorize({ sessionId: "s-1", mediaFileId: "mf-1", profileId: "profile-1", userId: "u-1" })).toEqual({
			allowed: true,
		});
		expect(seen).toEqual(["plugin.history_context_required"]);
		expect(await history.read({})).toHaveLength(1);

		// Inside a route handler: the route's context is suspended for the
		// authorizer and restored for the rest of the handler.
		const result = await host.callRoute("GET", "/check", { user: { id: "u-1", role: "user", profileId: "profile-1" } });
		expect(result.body).toEqual({ suspended: ["plugin.history_context_required"], watched: 1 });
		// The manual binding is back once the route returns.
		expect(await history.read({})).toHaveLength(1);
	});

	test("programmed playback terminate results are read per call, like authorize", async () => {
		const playback: { terminateResults?: readonly boolean[] | undefined } = { terminateResults: [false] };
		const host = createPluginTestHost({ declaredCapabilities: ["playbackAuthorize"], playback });

		expect(await host.playback?.terminate("s-1")).toBe(false);
		// Replacing (not mutating) the queue after construction is seen by the
		// next call, as a replaced `authorize` would be.
		playback.terminateResults = [false, true, false];
		expect(await host.playback?.terminate("s-2")).toBe(true);
		expect(await host.playback?.terminate("s-3")).toBe(false);
		expect(host.playbackTerminations).toEqual([
			{ sessionId: "s-1", reason: undefined },
			{ sessionId: "s-2", reason: undefined },
			{ sessionId: "s-3", reason: undefined },
		]);
	});

	test("auth providers refuse invalid definitions and duplicates with production codes", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["authProvider"] });
		const authenticate = async () => null;

		expect(() => host.authProviders?.register({ id: "bad id", displayName: "Bad", authenticate })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.auth_provider_id_invalid" }),
		);
		expect(() => host.authProviders?.register({ id: "blank-name", displayName: "   ", authenticate })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.auth_provider_name_invalid" }),
		);
		expect(() =>
			host.authProviders?.register({
				id: "methods",
				displayName: "Methods",
				getMethods: "nope",
				authenticate,
			} as unknown as PluginAuthProvider),
		).toThrow(expect.objectContaining({ category: "validation", code: "plugin.auth_provider_methods_invalid" }));
		expect(() =>
			host.authProviders?.register({
				id: "claims",
				displayName: "Claims",
				mapClaims: "nope",
				authenticate,
			} as unknown as PluginAuthProvider),
		).toThrow(expect.objectContaining({ category: "validation", code: "plugin.auth_provider_claims_invalid" }));
		expect(() => host.authProviders?.register({ id: "flow", displayName: "Flow", begin: async () => null })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.auth_provider_flow_invalid" }),
		);
		expect(() => host.authProviders?.register({ id: "no-flow", displayName: "No Flow" })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.auth_provider_authenticate_invalid" }),
		);
		expect(host.registeredAuthProviders).toEqual([]);

		const provider = { id: "ldap", displayName: "  LDAP  ", authenticate };
		await host.authProviders?.register(provider);
		expect(host.registeredAuthProviders.map((registered) => ({ id: registered.id, displayName: registered.displayName }))).toEqual([
			{ id: "ldap", displayName: "LDAP" },
		]);
		expect(Object.isFrozen(host.registeredAuthProviders[0])).toBe(true);

		provider.displayName = "Changed";
		expect(host.registeredAuthProviders[0]?.displayName).toBe("LDAP");

		expect(() => host.authProviders?.register({ id: "ldap", displayName: "LDAP Again", authenticate })).toThrow(
			expect.objectContaining({ category: "conflict", code: "plugin.auth_provider_duplicate", params: { provider: "ldap" } }),
		);
		expect(host.registeredAuthProviders).toHaveLength(1);
	});

	test("auth providers refuse invalid method descriptors with the production code", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["authProvider"] });
		const authenticate = async () => null;
		const begin = async () => null;
		const complete = async () => null;

		expect(() => host.authProviders?.register({ id: "empty-methods", displayName: "Empty", authenticate, getMethods: () => [] })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.auth_provider_methods_invalid" }),
		);
		expect(() =>
			host.authProviders?.register({
				id: "throwing-methods",
				displayName: "Throwing",
				authenticate,
				getMethods: () => {
					throw new Error("unreadable");
				},
			}),
		).toThrow(expect.objectContaining({ category: "validation", code: "plugin.auth_provider_methods_invalid" }));
		expect(() =>
			host.authProviders?.register({
				id: "password-method",
				displayName: "Password Method",
				begin,
				complete,
				getMethods: () => [{ id: "password", displayName: "Password", type: "password" }],
			}),
		).toThrow(expect.objectContaining({ category: "validation", code: "plugin.auth_provider_methods_invalid" }));
		expect(() =>
			host.authProviders?.register({
				id: "duplicate-methods",
				displayName: "Duplicate",
				authenticate,
				getMethods: () => [
					{ id: "password", displayName: "Password", type: "password" },
					{ id: "password", displayName: "Again", type: "password" },
				],
			}),
		).toThrow(expect.objectContaining({ category: "validation", code: "plugin.auth_provider_methods_invalid" }));
		expect(host.registeredAuthProviders).toEqual([]);

		await host.authProviders?.register({
			id: "custom",
			displayName: "Custom",
			authenticate,
			getMethods: () => [{ id: "password", displayName: "Password", type: "password" }],
		});
		await host.authProviders?.register({
			id: "external",
			displayName: "External",
			begin,
			complete,
			getMethods: () => [{ id: "sso", displayName: "SSO", type: "redirect" }],
		});
		expect(host.registeredAuthProviders.map((provider) => provider.id)).toEqual(["custom", "external"]);
	});

	test("notification channels refuse a duplicate id and deliver to every channel despite failures", async () => {
		const host = createPluginTestHost();
		const received: string[] = [];

		host.notificationChannels.register({
			id: "first",
			deliver: (notification) => {
				notification.title = "Mutated";
				received.push(`first:${notification.title}`);

				return Promise.reject(new Error("channel down"));
			},
		});
		expect(() => host.notificationChannels.register({ id: "first", deliver: () => Promise.resolve() })).toThrow(
			expect.objectContaining({
				category: "conflict",
				code: "plugin.notification_channel.duplicate",
				params: { pluginId: "test-plugin", channelId: "first" },
			}),
		);
		host.notificationChannels.register({
			id: "second",
			deliver: (notification) => {
				received.push(`second:${notification.title}`);

				return Promise.resolve();
			},
		});
		host.notificationChannels.register({
			id: "third",
			deliver: (notification) => {
				received.push(`third:${notification.title}`);

				return Promise.reject(new Error("later failure"));
			},
		});

		const notification = { id: "n-1", userId: "u-1", type: "info", title: "Hello" };
		await expect(host.deliverToChannels(notification)).rejects.toThrow("channel down");
		expect(received).toEqual(["first:Mutated", "second:Hello", "third:Hello"]);
		expect(notification.title).toBe("Hello");
		expect(host.registeredChannels.map((channel) => channel.id)).toEqual(["first", "second", "third"]);
	});

	test("notification channels are still attempted when a channel throws synchronously or cloning fails", async () => {
		const host = createPluginTestHost();
		const received: string[] = [];

		host.notificationChannels.register({
			id: "sync-first",
			deliver: () => {
				throw new Error("sync down");
			},
		});
		host.notificationChannels.register({
			id: "second",
			deliver: (notification) => {
				received.push(notification.title);

				return Promise.resolve();
			},
		});

		await expect(host.deliverToChannels({ id: "n-1", userId: "u-1", type: "info", title: "Hello" })).rejects.toThrow("sync down");
		expect(received).toEqual(["Hello"]);

		const cloneHost = createPluginTestHost();
		const clonedReceived: string[] = [];
		cloneHost.notificationChannels.register({
			id: "first",
			deliver: (notification) => {
				clonedReceived.push(notification.title);

				return Promise.resolve();
			},
		});
		cloneHost.notificationChannels.register({
			id: "second",
			deliver: (notification) => {
				clonedReceived.push(notification.title);

				return Promise.resolve();
			},
		});

		await expect(
			cloneHost.deliverToChannels({ id: "n-2", userId: "u-1", type: "info", title: "Hello", data: { callback: () => 1 } }),
		).rejects.toThrow("can not be cloned");
		expect(clonedReceived).toEqual([]);
	});

	test("unseeded media reads and ffmpeg analysis keep their permissive defaults", async () => {
		const host = createPluginTestHost();
		expect(await host.media.getRevision("mf-1")).toBeNull();
		expect(await host.media.listAllMediaFiles()).toEqual([]);
		expect(await host.media.listEpisodeFilesBySeason()).toEqual(new Map());
		expect(await host.ffmpeg.runAnalyse()).toEqual({ exitCode: 0, stderr: "" });
	});

	test("setMediaFile carries path and duration and setMediaRevision returns the seeded fingerprint", async () => {
		const host = createPluginTestHost();
		const file = {
			id: "mf-1",
			metadataId: "md-1",
			fileName: "movie.mkv",
			filePath: "/library/movie.mkv",
			durationMs: 1_234_000,
			available: true,
		};
		host.setMediaFile(file);
		expect(await host.media.get("mf-1")).toEqual(file);

		const revision = { size: 4096, sourceMtimeMs: 1_700_000_000_000, audioStreams: [{ index: 0, channels: 6, isDefault: true }] };
		host.setMediaRevision("mf-1", revision);
		expect(await host.media.getRevision("mf-1")).toEqual(revision);

		host.setMediaRevision("mf-1", null);
		expect(await host.media.getRevision("mf-1")).toBeNull();
	});

	test("setAllMediaFiles seeds the library list and paging respects offset and limit", async () => {
		const host = createPluginTestHost();
		const movies = [
			{
				mediaFileId: "f1",
				metadataId: "md-1",
				filePath: "/library/1.mkv",
				fileName: "1.mkv",
				durationSeconds: 100,
				mediaType: "movie" as const,
			},
			{
				mediaFileId: "f2",
				metadataId: "md-2",
				filePath: "/library/2.mkv",
				fileName: "2.mkv",
				durationSeconds: 200,
				mediaType: "movie" as const,
			},
			{
				mediaFileId: "f3",
				metadataId: "md-3",
				filePath: "/library/3.mkv",
				fileName: "3.mkv",
				durationSeconds: 300,
				mediaType: "movie" as const,
			},
		];
		host.setAllMediaFiles(movies);

		expect(await host.media.listAllMediaFiles()).toEqual(movies);
		expect(await host.media.listAllMediaFiles({ offset: 1, limit: 1 })).toEqual([
			{
				mediaFileId: "f2",
				metadataId: "md-2",
				filePath: "/library/2.mkv",
				fileName: "2.mkv",
				durationSeconds: 200,
				mediaType: "movie",
			},
		]);
		// The server clamps limit into 1..10000, so 0 returns the first row, not an empty page.
		expect(await host.media.listAllMediaFiles({ limit: 0 })).toEqual([
			{
				mediaFileId: "f1",
				metadataId: "md-1",
				filePath: "/library/1.mkv",
				fileName: "1.mkv",
				durationSeconds: 100,
				mediaType: "movie",
			},
		]);
	});

	test("listAllMediaFiles applies the production page bounds: default and maximum 10000, limit at least 1", async () => {
		const host = createPluginTestHost();
		const files = Array.from({ length: 10_001 }, (_, index) => {
			const number = index + 1;

			return {
				mediaFileId: `f${number}`,
				metadataId: `md-${number}`,
				filePath: `/library/${number}.mkv`,
				fileName: `${number}.mkv`,
				durationSeconds: 100,
				mediaType: "movie" as const,
			};
		});
		host.setAllMediaFiles(files);

		const defaultPage = await host.media.listAllMediaFiles();
		expect(defaultPage).toHaveLength(10_000);
		expect(defaultPage[0]?.mediaFileId).toBe("f1");
		expect(defaultPage.at(-1)?.mediaFileId).toBe("f10000");

		expect(await host.media.listAllMediaFiles({ limit: 20_000 })).toHaveLength(10_000);
		expect(await host.media.listAllMediaFiles({ limit: Number.NaN })).toHaveLength(10_000);
		expect((await host.media.listAllMediaFiles({ limit: 0 })).map((file) => file.mediaFileId)).toEqual(["f1"]);
		expect((await host.media.listAllMediaFiles({ offset: -2, limit: 2 })).map((file) => file.mediaFileId)).toEqual(["f1", "f2"]);
		expect((await host.media.listAllMediaFiles({ limit: 1.9, offset: 1.9 })).map((file) => file.mediaFileId)).toEqual(["f2"]);
	});

	test("setEpisodeFilesBySeason returns the seeded episode files", async () => {
		const host = createPluginTestHost();
		const episode = {
			mediaFileId: "e1",
			filePath: "/library/episode.mkv",
			fileName: "episode.mkv",
			durationSeconds: 42,
			seasonId: "s1",
			episodeId: "ep1",
			episodeNumber: 1,
		};
		host.setEpisodeFilesBySeason(new Map([["s1", [episode]]]));

		expect(await host.media.listEpisodeFilesBySeason()).toEqual(new Map([["s1", [episode]]]));
	});

	test("setFfmpegAnalyseResult is returned until the host is reset", async () => {
		const host = createPluginTestHost();
		host.setFfmpegAnalyseResult({ exitCode: 2, stdout: new Uint8Array([1, 2, 3]), stderr: "probe failed" });
		expect(await host.ffmpeg.runAnalyse()).toEqual({
			exitCode: 2,
			stdout: new Uint8Array([1, 2, 3]),
			stderr: "probe failed",
		});

		host.setFfmpegAnalyseResult({ exitCode: 1 });
		expect(await host.ffmpeg.runAnalyse()).toEqual({ exitCode: 1, stderr: "" });

		host.resetFfmpegAnalyseResult();
		expect(await host.ffmpeg.runAnalyse()).toEqual({ exitCode: 0, stderr: "" });
	});

	test("a route response whose stream is not a stream refuses like production", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/bad-stream",
				access: "user",
				handler: () => ({ stream: 42 }) as unknown as PluginHttpResponse,
			}),
		);

		await expect(host.callRoute("GET", "/bad-stream", { user: { id: "u-1", role: "user" } })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.route_response_invalid",
		});
	});

	test("callRoute preserves an SSE stream and readRouteStream decodes its frames", async () => {
		const host = createPluginTestHost();
		const events = (async function* () {
			yield { sequence: 1 };
			await Promise.resolve();
			yield { sequence: 2 };
		})();
		await host.routes.register(
			route({
				method: "GET",
				path: "/events",
				access: "user",
				handler: () => sse(events),
			}),
		);

		const result = await host.callRoute("GET", "/events", { user: { id: "u-1", role: "user" } });
		expect(result.status).toBe(200);
		expect(result.headers["content-type"]).toBe("text/event-stream");
		expect(await readRouteStream(result)).toBe('data: {"sequence":1}\n\ndata: {"sequence":2}\n\n');
	});

	test("callRoute keeps a buffered body alongside an async iterable stream", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/both",
				access: "user",
				handler: () => ({
					status: 201,
					body: { buffered: true },
					stream: (async function* () {
						yield new TextEncoder().encode("one ");
						await Promise.resolve();
						yield new TextEncoder().encode("two");
					})(),
				}),
			}),
		);

		const result = await host.callRoute("GET", "/both", { user: { id: "u-1", role: "user" } });
		expect(result.status).toBe(201);
		expect(result.body).toEqual({ buffered: true });
		expect(await readRouteStream(result)).toBe("one two");
	});

	test("public routes are callable without a user and receive an anonymous identity", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/public",
				access: "public",
				handler: ({ user, isPublic }) => ok({ id: user.id, role: user.role, isPublic }),
			}),
		);

		expect(await host.callRoute("GET", "/public")).toEqual({
			status: 200,
			headers: {},
			body: { id: "", role: "public", isPublic: true },
		});
	});

	test("callRoute hands the caller's profile id on authenticated routes and none on public routes", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/mine",
				access: "user",
				handler: ({ user }) => ok({ profileId: user.profileId ?? null }),
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/open",
				access: "public",
				handler: ({ user }) => ok({ id: user.id, profileId: user.profileId ?? null }),
			}),
		);

		expect(await host.callRoute("GET", "/mine", { user: { id: "u-1", role: "user", profileId: "p-1" } })).toEqual({
			status: 200,
			headers: {},
			body: { profileId: "p-1" },
		});
		expect(await host.callRoute("GET", "/mine", { user: { id: "u-1", role: "user" } })).toEqual({
			status: 200,
			headers: {},
			body: { profileId: null },
		});
		expect(await host.callRoute("GET", "/open", { user: { id: "u-1", role: "admin", profileId: "p-1" } })).toEqual({
			status: 200,
			headers: {},
			body: { id: "", profileId: null },
		});
	});

	test("callRoute forwards the caller and profile display names on authenticated routes and none on public routes", async () => {
		const host = createPluginTestHost();
		await host.routes.register(
			route({
				method: "GET",
				path: "/mine",
				access: "user",
				handler: ({ user }) => ok({ name: user.name ?? null, profileName: user.profileName ?? null }),
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/open",
				access: "public",
				handler: ({ user }) => ok({ name: user.name ?? null, profileName: user.profileName ?? null }),
			}),
		);

		expect(
			await host.callRoute("GET", "/mine", { user: { id: "u-1", role: "user", name: "Ada", profileId: "p-1", profileName: "Kids" } }),
		).toEqual({
			status: 200,
			headers: {},
			body: { name: "Ada", profileName: "Kids" },
		});
		expect(await host.callRoute("GET", "/mine", { user: { id: "u-1", role: "user" } })).toEqual({
			status: 200,
			headers: {},
			body: { name: null, profileName: null },
		});
		expect(
			await host.callRoute("GET", "/open", { user: { id: "u-1", role: "admin", name: "Ada", profileId: "p-1", profileName: "Kids" } }),
		).toEqual({
			status: 200,
			headers: {},
			body: { name: null, profileName: null },
		});
	});

	test("http.fetch answers from programmed responders and records every call", async () => {
		const host = createPluginTestHost({
			httpFetchResponders: [
				(request) =>
					request.method === "POST" ? { status: 201, headers: { "content-type": "application/json" }, body: '{"ok":true}' } : undefined,
				() => new Response("plain"),
			],
		});

		const created = await host.http.fetch("https://api.example.test/items", {
			method: "post",
			headers: { authorization: "Bearer token" },
			body: '{"n":1}',
		});
		expect(created.status).toBe(201);
		expect(await created.json()).toEqual({ ok: true });

		// A returned Response is cloned per call, so the same responder answers twice.
		expect(await (await host.http.fetch(new URL("https://api.example.test/ping"))).text()).toBe("plain");
		expect(await (await host.http.fetch(new Request("https://api.example.test/ping"))).text()).toBe("plain");

		expect(host.httpRequests).toEqual([
			{ url: "https://api.example.test/items", method: "POST", headers: { authorization: "Bearer token" }, body: '{"n":1}' },
			{ url: "https://api.example.test/ping", method: "GET", headers: {}, body: "" },
			{ url: "https://api.example.test/ping", method: "GET", headers: {}, body: "" },
		]);
	});

	test("http.fetch without a programmed responder refuses instead of inventing a success", async () => {
		const host = createPluginTestHost();

		await expect(host.http.fetch("https://api.example.test/missing")).rejects.toMatchObject({
			category: "internal",
			code: "plugin.test_host_unsupported",
			params: { capability: "httpFetch" },
		});
		expect(host.httpRequests).toEqual([expect.objectContaining({ url: "https://api.example.test/missing", method: "GET" })]);
	});

	test("http.fetch with an already-aborted signal rejects with its reason and records nothing", async () => {
		const host = createPluginTestHost({ httpFetchResponders: [() => ({ status: 200, body: "ok" })] });
		const reason = new Error("cancelled by the caller");
		const controller = new AbortController();
		controller.abort(reason);

		await expect(host.http.fetch("https://api.example.test/items", { signal: controller.signal })).rejects.toBe(reason);
		await expect(host.http.fetch(new Request("https://api.example.test/items", { signal: controller.signal }))).rejects.toBe(reason);
		expect(host.httpRequests).toEqual([]);
	});

	test("http.fetch aborted while a responder answers rejects with the signal's reason and keeps the recording", async () => {
		let release: () => void = () => undefined;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let answering: () => void = () => undefined;
		const begun = new Promise<void>((resolve) => {
			answering = resolve;
		});
		const host = createPluginTestHost({
			httpFetchResponders: [
				async () => {
					answering();
					await gate;

					return { status: 200, body: "late" };
				},
			],
		});
		const reason = new Error("stop waiting");
		const controller = new AbortController();
		const pending = host.http.fetch("https://api.example.test/slow", { signal: controller.signal });

		await begun;
		controller.abort(reason);

		await expect(pending).rejects.toBe(reason);
		expect(host.httpRequests).toEqual([expect.objectContaining({ url: "https://api.example.test/slow", method: "GET" })]);
		release();
	});

	test("history reads are newest-first with production paging and a refused bad since", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["historyRead"] });
		const entry = (metadataId: string, watchedAt: string) => ({
			mediaFileId: `mf-${metadataId}`,
			metadataId,
			profileId: "profile-1",
			watchedAt,
			position: 10,
			duration: 100,
			completed: false,
		});
		host.setHistoryEntries([
			entry("old", "2026-01-01T00:00:00Z"),
			entry("new", "2026-01-03T00:00:00Z"),
			entry("mid", "2026-01-02T00:00:00Z"),
		]);
		host.setRequestProfile("profile-1");

		const history = host.history;
		if (!history) throw new Error("history capability was not created");
		const ids = (entries: Array<{ metadataId: string }>): string[] => entries.map((item) => item.metadataId);

		expect(ids(await history.read({ profileId: "profile-1" }))).toEqual(["new", "mid", "old"]);
		expect(ids(await history.read({ profileId: "profile-1", limit: -1 }))).toEqual(["new"]);
		expect(await history.read({ profileId: "profile-1", limit: Number.NaN })).toHaveLength(3);
		expect(ids(await history.read({ profileId: "profile-1", offset: -2 }))).toEqual(["new", "mid", "old"]);
		expect(ids(await history.read({ profileId: "profile-1", offset: Number.NaN }))).toEqual(["new", "mid", "old"]);
		expect(ids(await history.read({ profileId: "profile-1", offset: Number.POSITIVE_INFINITY }))).toEqual(["new", "mid", "old"]);
		expect(ids(await history.read({ profileId: "profile-1", offset: Number.NEGATIVE_INFINITY }))).toEqual(["new", "mid", "old"]);
		expect(ids(await history.read({ profileId: "profile-1", since: "2026-01-02T00:00:00Z" }))).toEqual(["new", "mid"]);
		await expect(history.read({ profileId: "profile-1", since: "not-a-date" })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.history.invalid_since",
			params: { since: "not-a-date" },
		});
	});

	test("history is scoped to the bound request profile and stats count the seeded genres", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["historyRead"] });
		const entry = (metadataId: string, profileId: string, position: number, completed = false) => ({
			mediaFileId: `mf-${metadataId}-${profileId}`,
			metadataId,
			profileId,
			watchedAt: "2026-01-02T00:00:00Z",
			position,
			duration: 100,
			completed,
		});
		host.setMetadataItem({
			id: "md-1",
			type: "movie",
			title: "One",
			releaseDate: "2020-01-01",
			contentRating: null,
			externalIds: [],
			genres: [{ name: "Drama" }, { name: "Comedy" }],
		});
		host.setMetadataItem({
			id: "md-2",
			type: "movie",
			title: "Two",
			releaseDate: "2021-01-01",
			contentRating: null,
			externalIds: [],
			genres: [{ name: "Drama" }],
		});
		host.setHistoryEntries([
			entry("md-1", "profile-1", 60, true),
			entry("md-2", "profile-1", 30),
			entry("md-1", "profile-1", 10),
			entry("md-3", "profile-1", 5),
			entry("md-2", "profile-2", 99),
		]);

		const history = host.history;
		if (!history) throw new Error("history capability was not created");

		// Without a request binding (the background case) both reads refuse, as in production.
		await expect(history.read({})).rejects.toMatchObject({ category: "forbidden", code: "plugin.history_context_required" });
		await expect(history.stats()).rejects.toMatchObject({ category: "forbidden", code: "plugin.history_context_required" });

		host.setRequestProfile("profile-1");

		await expect(history.read({ profileId: "profile-2" })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.history_profile_forbidden",
		});
		await expect(history.stats({ profileId: "profile-2" })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.history_profile_forbidden",
		});

		// The bound profile is the scope even when the caller names none: profile-2's entry never appears.
		expect((await history.read({})).map((readEntry) => readEntry.profileId)).toEqual(["profile-1", "profile-1", "profile-1", "profile-1"]);
		expect(await history.stats()).toEqual({
			totalWatchTime: 105,
			completedCount: 1,
			topMetadataIds: [
				{ metadataId: "md-1", count: 2 },
				{ metadataId: "md-2", count: 1 },
				{ metadataId: "md-3", count: 1 },
			],
			topGenres: [
				{ genre: "Drama", count: 3 },
				{ genre: "Comedy", count: 2 },
			],
		});

		// Clearing the binding puts the host back in the background case.
		host.setRequestProfile(undefined);
		await expect(history.read({ profileId: "profile-1" })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.history_context_required",
		});
	});

	test("history stats break count ties by binary order, like the production SQL ordering", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["historyRead"] });
		const entry = (metadataId: string) => ({
			mediaFileId: `mf-${metadataId}`,
			metadataId,
			profileId: "profile-1",
			watchedAt: "2026-01-01T00:00:00Z",
			position: 10,
			duration: 100,
			completed: false,
		});
		host.setMetadataItem({
			id: "Z-title",
			type: "movie",
			title: "Zed",
			releaseDate: "2020-01-01",
			contentRating: null,
			externalIds: [],
			genres: [{ name: "action" }],
		});
		host.setMetadataItem({
			id: "a-title",
			type: "movie",
			title: "Ay",
			releaseDate: "2020-01-01",
			contentRating: null,
			externalIds: [],
			genres: [{ name: "Drama" }],
		});
		host.setHistoryEntries([entry("Z-title"), entry("a-title")]);
		host.setRequestProfile("profile-1");

		const history = host.history;
		if (!history) throw new Error("history capability was not created");

		// Equal counts: SQL asc() is binary collation ("Z" < "a", "D" < "a"), while
		// locale-aware ordering would put "a-title"/"action" first.
		const stats = await history.stats();
		expect(stats.topMetadataIds).toEqual([
			{ metadataId: "Z-title", count: 1 },
			{ metadataId: "a-title", count: 1 },
		]);
		expect(stats.topGenres).toEqual([
			{ genre: "Drama", count: 1 },
			{ genre: "action", count: 1 },
		]);
	});

	test("history stats break count ties by SQLite binary (UTF-8 byte) order, not UTF-16 code-unit order", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["historyRead"] });
		const entry = (metadataId: string) => ({
			mediaFileId: `mf-${metadataId}`,
			metadataId,
			profileId: "profile-1",
			watchedAt: "2026-01-01T00:00:00Z",
			position: 10,
			duration: 100,
			completed: false,
		});
		// Supplementary-plane characters (U+1F3AC, U+1F600) sort after every BMP
		// character in UTF-8 byte order (0xF0…) but before U+FF3A/U+FFFF in UTF-16
		// code-unit order (lead surrogates 0xD83C/0xD83D), so the fifth place in
		// the top-5 distinguishes the two collations. The expected order is
		// SQLite's `ORDER BY … ASC` (BINARY collation) over the same strings.
		const ids = ["Z", "a", "z", "\u00E9", "\uFF3A", "\uFFFF", "\u{1F3AC}", "\u{1F600}"];
		for (const id of ids) {
			host.setMetadataItem({
				id,
				type: "movie",
				title: `Title ${id}`,
				releaseDate: "2020-01-01",
				contentRating: null,
				externalIds: [],
				genres: [{ name: id }],
			});
		}
		host.setHistoryEntries(ids.map(entry));
		host.setRequestProfile("profile-1");

		const history = host.history;
		if (!history) throw new Error("history capability was not created");

		const stats = await history.stats();
		const binaryOrder = ["Z", "a", "z", "\u00E9", "\uFF3A"];
		expect(stats.topMetadataIds).toEqual(binaryOrder.map((metadataId) => ({ metadataId, count: 1 })));
		expect(stats.topGenres).toEqual(binaryOrder.map((genre) => ({ genre, count: 1 })));
	});

	test("profile policy rules validate their default, refuse duplicates and read back defaults", async () => {
		const host = createPluginTestHost();

		expect(() => host.profilePolicies.defineRule({ key: "cap", type: "number", default: "high" })).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "profile_policy.rule_invalid_default",
				params: { key: "cap" },
			}),
		);
		expect(() => host.profilePolicies.defineRule({ key: "mode", type: "enum", default: "a" })).toThrow(
			expect.objectContaining({ code: "profile_policy.rule_invalid_default" }),
		);

		expect(
			host.profilePolicies.defineRule({
				key: "cap",
				type: "boolean",
				default: true,
				label: "x".repeat(130),
				description: "y".repeat(600),
			}),
		).toBe("plugin.test-plugin.cap");
		expect(() => host.profilePolicies.defineRule({ key: "cap", type: "boolean", default: false })).toThrow(
			expect.objectContaining({ code: "profile_policy.rule_duplicate" }),
		);
		expect(host.definedPolicyRules[0]?.label).toHaveLength(120);
		expect(host.definedPolicyRules[0]?.description).toHaveLength(500);

		host.profilePolicies.defineRule({ key: "mode", type: "enum", default: "auto", options: ["auto", "manual"] });
		host.profilePolicyRules.set("profile-1", { "plugin.test-plugin.cap": false });

		const policy = await host.profilePolicies.getForProfile("profile-1");
		expect(policy.rules).toEqual({
			"content.restrictRatings": false,
			"content.allowedRatings": [],
			"content.includeUnrated": true,
			"playback.block": false,
			"downloads.block": false,
			"profiles.blockCreation": false,
			"profiles.lockSwitching": false,
			"plugin.test-plugin.cap": false,
			"plugin.test-plugin.mode": "auto",
		});
		const other = await host.profilePolicies.getForProfile("profile-2");
		expect(other.rules["plugin.test-plugin.cap"]).toBe(true);
	});

	test("profile policies report core defaults for unknown profiles and a seeded policy identity", async () => {
		const host = createPluginTestHost();

		const unrestricted = await host.profilePolicies.getForProfile("profile-unknown");
		expect(unrestricted).toEqual({
			id: null,
			name: null,
			rules: {
				"content.restrictRatings": false,
				"content.allowedRatings": [],
				"content.includeUnrated": true,
				"playback.block": false,
				"downloads.block": false,
				"profiles.blockCreation": false,
				"profiles.lockSwitching": false,
			},
		});

		host.profilePolicyIdentities.set("profile-1", { id: "policy-kids", name: "Kids" });
		host.profilePolicyRules.set("profile-1", { "playback.block": true, "content.restrictRatings": true, "content.allowedRatings": ["G"] });

		const simulated = await host.profilePolicies.getForProfile("profile-1");
		expect(simulated.id).toBe("policy-kids");
		expect(simulated.name).toBe("Kids");
		expect(simulated.rules["playback.block"]).toBe(true);
		expect(simulated.rules["content.allowedRatings"]).toEqual(["G"]);
		expect(simulated.rules["content.includeUnrated"]).toBe(true);
	});

	test("seeded profile policy keys with no defined rule are dropped, like production resolve", async () => {
		const host = createPluginTestHost();

		// Seeded before the rule exists: production keeps stored values of a
		// missing plugin rule, so defining the rule later revives its seed.
		host.profilePolicyRules.set("profile-1", {
			"playback.block": true,
			"plugin.test-plugin.late": false,
			"plugin.test-plugin.undefined-by-anyone": true,
			"totally.unknown": "x",
		});
		host.profilePolicies.defineRule({ key: "late", type: "boolean", default: true });

		const policy = await host.profilePolicies.getForProfile("profile-1");
		expect(policy.rules).toEqual({
			"content.restrictRatings": false,
			"content.allowedRatings": [],
			"content.includeUnrated": true,
			"playback.block": true,
			"downloads.block": false,
			"profiles.blockCreation": false,
			"profiles.lockSwitching": false,
			"plugin.test-plugin.late": false,
		});
		// Filtering happens at read: the seed map keeps its entries untouched.
		expect(host.profilePolicyRules.get("profile-1")?.["totally.unknown"]).toBe("x");
	});

	test("profile policy rules refuse defaults production validation rejects, and copy their options", () => {
		const host = createPluginTestHost();
		const refused = (rule: Parameters<typeof host.profilePolicies.defineRule>[0]) =>
			expect.objectContaining({ category: "validation", code: "profile_policy.rule_invalid_default", params: { key: rule.key } });

		expect(() => host.profilePolicies.defineRule({ key: "mode", type: "enum", default: "other", options: ["auto", "manual"] })).toThrow(
			refused({ key: "mode", type: "enum", default: "other" }),
		);
		expect(() => host.profilePolicies.defineRule({ key: "cap", type: "number", default: Number.NaN })).toThrow(
			refused({ key: "cap", type: "number", default: Number.NaN }),
		);
		expect(() => host.profilePolicies.defineRule({ key: "cap", type: "number", min: 0, max: 10, default: 11 })).toThrow(
			refused({ key: "cap", type: "number", min: 0, max: 10, default: 11 }),
		);
		expect(() => host.profilePolicies.defineRule({ key: "label", type: "string", default: "x".repeat(201) })).toThrow(
			refused({ key: "label", type: "string", default: "x".repeat(201) }),
		);
		expect(() => host.profilePolicies.defineRule({ key: "tags", type: "string_array", default: ["ok", "  "] })).toThrow(
			refused({ key: "tags", type: "string_array", default: ["ok", "  "] }),
		);
		expect(() =>
			host.profilePolicies.defineRule({
				key: "tags",
				type: "string_array",
				default: Array.from({ length: 501 }, (_, index) => `item-${index}`),
			}),
		).toThrow(refused({ key: "tags", type: "string_array", default: [] }));

		// Boundary values production accepts still register.
		expect(host.profilePolicies.defineRule({ key: "label", type: "string", default: "x".repeat(200) })).toBe("plugin.test-plugin.label");
		expect(host.profilePolicies.defineRule({ key: "cap", type: "number", min: 0, max: 10, default: 10 })).toBe("plugin.test-plugin.cap");

		const options = ["auto", "manual"];
		host.profilePolicies.defineRule({ key: "mode", type: "enum", default: "auto", options });
		options.push("sneaky");

		expect(host.definedPolicyRules.find((rule) => rule.key === "mode")?.options).toEqual(["auto", "manual"]);
	});

	test("blob expiry follows the injected clock and returned metadata is a copy", async () => {
		let current = Date.parse("2026-01-01T00:00:00.000Z");
		const host = createPluginTestHost({ now: () => current });

		const metadata = await host.storage.putBlob("blob", new Uint8Array([1, 2, 3]), { contentType: "text/plain", expiresInMs: 1000 });
		expect(metadata.createdAt).toBe("2026-01-01T00:00:00.000Z");
		metadata.expiresAt = "2999-01-01T00:00:00.000Z";
		metadata.size = 999;

		const blob = await host.storage.getBlob("blob");
		expect(blob?.size).toBe(3);
		expect(blob?.expiresAt).toBe("2026-01-01T00:00:01.000Z");

		current += 2000;
		expect(await host.storage.getBlob("blob")).toBeUndefined();
	});

	test("a blob delete cannot interleave with an in-flight put of the same key", async () => {
		const host = createPluginTestHost();
		const options = { contentType: "text/plain", expiresInMs: 60_000 };
		const { blob, release } = gatedBlob();

		const putting = host.storage.putBlob("blob", blob, options);
		const deleting = host.storage.deleteBlob("blob");
		release();
		await Promise.all([putting, deleting]);
		// The delete queued behind the put: without the lock it runs first,
		// deletes nothing, and the put's blob survives.
		expect(await host.storage.getBlob("blob")).toBeUndefined();
	});

	test("blob operations serialize across keys, like the server's per-plugin queue", async () => {
		const host = createPluginTestHost();
		const options = { contentType: "text/plain", expiresInMs: 60_000 };
		const { blob, release } = gatedBlob();

		const order: string[] = [];
		const putting = host.storage.putBlob("a", blob, options).then(() => order.push("put"));
		const reading = host.storage.getBlob("b").then(() => order.push("get"));
		const deleting = host.storage.deleteBlob("c").then(() => order.push("delete"));
		release();
		await Promise.all([putting, reading, deleting]);
		// A per-key lock would let the unrelated reads finish while the put is in flight.
		expect(order).toEqual(["put", "get", "delete"]);
	});

	test("an oversized blob is refused before its content is read", async () => {
		const host = createPluginTestHost();
		const blob = new Blob(["x"]);
		Object.defineProperty(blob, "size", { value: PLUGIN_MAX_BLOB_BYTES + 1 });
		let reads = 0;
		const readContent = blob.arrayBuffer.bind(blob);
		blob.arrayBuffer = () => {
			reads++;

			return readContent();
		};

		await expect(host.storage.putBlob("big", blob, { contentType: "application/octet-stream", expiresInMs: 1000 })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.blob.too_large",
		});
		expect(reads).toBe(0);
		expect(await host.storage.getBlob("big")).toBeUndefined();
	});

	test("the storage byte quota counts KV and blobs together without double-counting overwrites", async () => {
		const host = createPluginTestHost({ storageQuotaBytes: 10 });
		const blobOptions = { contentType: "text/plain", expiresInMs: 60_000 };

		await host.storage.set("a", "12345");

		// The serialized value is 7 bytes; a 4-byte blob would pass the 10-byte budget.
		await expect(host.storage.putBlob("b", new Uint8Array(4), blobOptions)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.storage_quota_exceeded",
			params: { maxBytes: 10 },
		});

		await host.storage.set("a", "12345");
		await host.storage.delete("a");
		await host.storage.putBlob("b", new Uint8Array(4), blobOptions);
		await host.storage.putBlob("b", new Uint8Array(4), blobOptions);

		await expect(host.storage.putBlob("c", new Uint8Array(7), blobOptions)).rejects.toMatchObject({
			code: "plugin.storage_quota_exceeded",
		});
		await expect(host.storage.set("d", "12345")).rejects.toMatchObject({ code: "plugin.storage_quota_exceeded" });
	});
});

describe("extension points", () => {
	const viewer = { userId: "user-9", email: "viewer@example.test", ip: null };

	test("a registration hook may normalize the name, and a refusal keeps the production code", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeUserRegister(({ candidate: value }) => ({ ...value, name: value.name.trim() }));

		expect(await host.runBeforeUserRegister({ email: viewer.email, name: "  Ada  ", ip: null, headers: {} })).toEqual({
			email: viewer.email,
			name: "Ada",
			ip: null,
			headers: {},
		});

		const gated = createPluginTestHost();
		gated.hooks.beforeUserRegister(({ candidate: value }) => {
			if (!value.headers["x-registration-invite"]) rejectPluginHook("An invitation code is required");

			return undefined;
		});
		await expect(gated.runBeforeUserRegister({ email: viewer.email, name: "Ada", ip: null, headers: {} })).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.hook_rejected",
		});
	});

	test("a registration candidate reaches the hook lower-cased, merged and without the withheld credentials", async () => {
		const host = createPluginTestHost();
		let seen: Record<string, string> | undefined;
		host.hooks.beforeUserRegister(({ candidate: value }) => {
			seen = value.headers;

			return undefined;
		});

		await host.runBeforeUserRegister({
			email: viewer.email,
			name: "Ada",
			ip: null,
			headers: { "X-Invite": "code", Authorization: "Bearer s", Cookie: "session=s", "X-Other": "1", "x-other": "2" },
		});

		expect(seen).toEqual({ "x-invite": "code", "x-other": "1, 2" });

		// A withheld credential is dropped before validation, like production: its value is never validated.
		await host.runBeforeUserRegister({
			email: viewer.email,
			name: "Ada",
			ip: null,
			headers: { Cookie: "a\nb", "X-Ok": "1" },
		});

		expect(seen).toEqual({ "x-ok": "1" });
	});

	test("a registration candidate with an invalid header value refuses without blaming the header name", async () => {
		const host = createPluginTestHost();
		let failure: unknown;
		try {
			await host.runBeforeUserRegister({ email: viewer.email, name: "Ada", ip: null, headers: { "x-ok": "a\nb" } });
		} catch (error) {
			failure = error;
		}

		expect(failure).toBeInstanceOf(PluginTestHostError);
		expect(failure).toMatchObject({
			category: "validation",
			code: "plugin.hook_candidate_invalid",
			params: { hook: "beforeUserRegister", field: "headers" },
		});
		expect(failure instanceof Error ? failure.message : "").toBe("The beforeUserRegister candidate carried invalid headers");
		expect(failure instanceof Error ? failure.cause : undefined).toBeInstanceOf(TypeError);
	});

	test("a login hook refuses the login only for the methods it rejects", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeUserLogin(({ candidate: value }) => {
			if (value.method === "api-key") rejectPluginHook("API keys are disabled");
		});

		await expect(host.runBeforeUserLogin({ ...viewer, method: "api-key" })).rejects.toMatchObject({
			code: "plugin.hook_rejected",
		});
		expect(await host.runBeforeUserLogin({ ...viewer, method: "password" })).toEqual({ ...viewer, method: "password" });
	});

	test("a deletion hook sees the account and its profiles, may refuse, and cannot change the candidate", async () => {
		const host = createPluginTestHost();
		const seen: unknown[] = [];
		host.hooks.beforeUserDelete(({ candidate }) => {
			seen.push({ frozen: Object.isFrozen(candidate), profiles: candidate.profiles });
			if (candidate.userId === "user-9") rejectPluginHook("The account still owns media requests");
		});

		const victim = {
			userId: "user-9",
			email: viewer.email,
			name: "Ada",
			role: "user" as const,
			profiles: [{ id: "profile-1", name: "Ada" }],
		};
		await expect(host.runBeforeUserDelete(victim)).rejects.toMatchObject({ category: "forbidden", code: "plugin.hook_rejected" });
		expect(await host.runBeforeUserDelete({ ...victim, userId: "user-10" })).toEqual({ ...victim, userId: "user-10" });
		expect(seen).toEqual([
			{ frozen: true, profiles: [{ id: "profile-1", name: "Ada" }] },
			{ frozen: true, profiles: [{ id: "profile-1", name: "Ada" }] },
		]);
	});

	test("a stream hook may lower the bitrate and the change reaches the next hook", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeStreamInit(({ candidate: value }) => ({ ...value, maxBitrate: 4000 }));
		host.hooks.beforeStreamInit(({ candidate: value }) => ({ ...value, subtitleId: value.subtitleId ?? "sub-en" }));

		expect(
			await host.runBeforeStreamInit({
				profileId: "profile-3",
				mediaFileId: "mf-1",
				mode: "direct-stream",
				maxBitrate: null,
				audioStreamIndex: 0,
				subtitleId: null,
			}),
		).toEqual({
			profileId: "profile-3",
			mediaFileId: "mf-1",
			mode: "direct-stream",
			maxBitrate: 4000,
			audioStreamIndex: 0,
			subtitleId: "sub-en",
		});
	});

	test("a notification hook can mute a notification with skip", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeNotificationCreate(({ candidate: value }) => ({ ...value, skip: true }));

		expect(
			await host.runBeforeNotificationCreate({
				userId: "user-9",
				profileId: null,
				type: "new_episode",
				title: "New episode",
				message: null,
				data: null,
			}),
		).toMatchObject({ type: "new_episode", skip: true });
	});

	test("a notification hook's changes are what gets captured, for users and admins alike", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeNotificationCreate(({ candidate: value }) => ({
			...value,
			title: "Changed",
			message: "Edited",
			data: { ...value.data, seen: true },
		}));

		await host.notifications.create({ userId: "user-1", profileId: "profile-1", type: "info", title: "Original", link: "/x" });
		await host.notifications.createForAdmins({ type: "info", title: "Broadcast" });

		expect(host.createdNotifications).toEqual([
			{ userId: "user-1", profileId: "profile-1", type: "info", title: "Changed", message: "Edited", data: { seen: true }, link: "/x" },
		]);
		expect(host.createdAdminNotifications).toEqual([{ type: "info", title: "Changed", message: "Edited", data: { seen: true } }]);
	});

	test("a notification muted by a hook is not captured and spends no quota slot", async () => {
		const host = createPluginTestHost({ notificationsPerDay: 1 });
		host.hooks.beforeNotificationCreate(({ candidate: value }) => (value.title === "Muted" ? { ...value, skip: true } : value));

		await host.notifications.create({ userId: "user-1", type: "info", title: "Muted" });
		await host.notifications.create({ userId: "user-1", type: "info", title: "Kept" });

		expect(host.createdNotifications.map((notification) => notification.title)).toEqual(["Kept"]);
	});

	test("a notification hook that returns the candidate unchanged adds no data key to the capture", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeNotificationCreate(({ candidate: value }) => value);

		await host.notifications.create({ userId: "user-1", type: "info", title: "Plain" });
		await host.notifications.createForAdmins({ type: "info", title: "Broadcast" });

		expect(host.createdNotifications).toEqual([{ userId: "user-1", type: "info", title: "Plain" }]);
		expect(host.createdAdminNotifications).toEqual([{ type: "info", title: "Broadcast" }]);
		const [captured] = host.createdNotifications;
		const [broadcast] = host.createdAdminNotifications;
		expect(captured && "data" in captured).toBe(false);
		expect(broadcast && "data" in broadcast).toBe(false);
	});

	test("a notification hook that changes only the title adds no data key to the capture", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeNotificationCreate(({ candidate: value }) => ({ ...value, title: "Changed" }));

		await host.notifications.create({ userId: "user-1", type: "info", title: "Original" });

		expect(host.createdNotifications).toEqual([{ userId: "user-1", type: "info", title: "Changed" }]);
		const [captured] = host.createdNotifications;
		expect(captured && "data" in captured).toBe(false);
	});

	test("a notification hook that returns nothing adds no data key to the capture", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeNotificationCreate(() => undefined);

		await host.notifications.create({ userId: "user-1", type: "info", title: "Plain" });

		expect(host.createdNotifications).toEqual([{ userId: "user-1", type: "info", title: "Plain" }]);
		const [captured] = host.createdNotifications;
		expect(captured && "data" in captured).toBe(false);
	});

	test("notifications beyond the daily quota refuse with the production code", async () => {
		const host = createPluginTestHost({ notificationsPerDay: 2 });

		await host.notifications.create({ userId: "user-1", type: "info", title: "One" });
		await host.notifications.create({ userId: "user-1", type: "info", title: "Two" });
		await expect(host.notifications.create({ userId: "user-1", type: "info", title: "Three" })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.notifications.rate_limited",
		});
		expect(host.createdNotifications).toHaveLength(2);
	});

	test("an admin broadcast counts once against the daily quota", async () => {
		const host = createPluginTestHost({ notificationsPerDay: 1 });

		await host.notifications.createForAdmins({ type: "info", title: "One" });
		await expect(host.notifications.createForAdmins({ type: "info", title: "Two" })).rejects.toMatchObject({
			code: "plugin.notifications.rate_limited",
		});
	});

	test("a plugin cannot emit a reserved notification type", async () => {
		const host = createPluginTestHost();

		await expect(host.notifications.create({ userId: "user-1", type: "security_alert", title: "Fake" })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.notification_type_reserved",
			params: { type: "security_alert" },
		});
		await expect(host.notifications.createForAdmins({ type: "worker_failed", title: "Fake" })).rejects.toMatchObject({
			code: "plugin.notification_type_reserved",
			params: { type: "worker_failed" },
		});
		expect(host.createdNotifications).toEqual([]);
		expect(host.createdAdminNotifications).toEqual([]);
	});

	test("the test host reserves every shared notification type and security/auth prefix", async () => {
		expect([...PLUGIN_RESERVED_NOTIFICATION_TYPES]).toEqual([
			"update_failed",
			"worker_failed",
			"resource_alert",
			"backup_verification_failed",
			"backup_stale",
			"notification_channel_failed",
		]);
		expect([...PLUGIN_RESERVED_NOTIFICATION_PREFIXES]).toEqual(["security", "auth"]);

		const host = createPluginTestHost();
		const reserved = [
			...PLUGIN_RESERVED_NOTIFICATION_TYPES,
			...PLUGIN_RESERVED_NOTIFICATION_PREFIXES,
			...PLUGIN_RESERVED_NOTIFICATION_PREFIXES.map((prefix) => `${prefix}_alert`),
		];
		for (const type of reserved) {
			await expect(host.notifications.create({ userId: "user-1", type, title: "Fake" })).rejects.toMatchObject({
				category: "validation",
				code: "plugin.notification_type_reserved",
				params: { type },
			});
		}
		expect(host.createdNotifications).toEqual([]);
	});

	test("a notification hook may not change the recipient or the type", async () => {
		const host = createPluginTestHost();
		host.hooks.beforeNotificationCreate(({ candidate: value }) => ({ ...value, type: "other" }));

		await expect(host.notifications.create({ userId: "user-1", type: "info", title: "Hello" })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.hook_candidate_invalid",
			params: { hook: "beforeNotificationCreate", field: "type" },
		});
		expect(host.createdNotifications).toEqual([]);
	});

	test("one event handler cannot mutate what another handler sees", async () => {
		const host = createPluginTestHost();
		const seen: number[] = [];
		host.events.on("notification.created", (payload) => {
			const nested = payload.data?.nested as { count: number };
			nested.count = 99;
		});
		host.events.on("notification.created", (payload) => {
			const nested = payload.data?.nested as { count: number } | undefined;
			seen.push(nested?.count ?? -1);
		});

		await host.emit("notification.created", {
			notificationId: "n-1",
			userId: "user-1",
			type: "info",
			title: "Hello",
			data: { nested: { count: 1 } },
		});

		expect(seen).toEqual([1]);
	});

	test("access policies receive a download and a subtitle read as the resource and action pairs", async () => {
		const host = createPluginTestHost();
		const seen: string[] = [];
		host.access.register({
			id: "recorder",
			beforeAccess: (context) => {
				seen.push(`${context.resource}:${context.action}`);

				return undefined;
			},
		});

		await host.checkAccess({ userId: "user-9", resource: "download", action: "download", mediaFileId: "mf-1" });
		await host.checkAccess({ userId: "user-9", resource: "subtitle", action: "read", mediaFileId: "mf-1" });

		expect(seen).toEqual(["download:download", "subtitle:read"]);
	});

	test("services refuse an invalid version with the production id and version params", () => {
		const host = createPluginTestHost();

		expect(() => host.services.provide({ id: "org.example.probe", version: "1.2" }, { answer: 42 })).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.service_invalid_version",
				params: { id: "org.example.probe", version: "1.2" },
			}),
		);
	});

	test("services refuse non-string ids, versions and ranges instead of registering or throwing a bare TypeError", () => {
		const host = createPluginTestHost();

		expect(() => host.services.provide({ id: undefined as never, version: "1.0.0" }, { answer: 42 })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.service_invalid_id" }),
		);
		expect(() => host.services.provide({ id: "org.example.probe", version: 42 as never }, { answer: 42 })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.service_invalid_version" }),
		);
		expect(host.services.list()).toEqual([]);
		expect(() => host.services.require("org.example.probe", 42 as never)).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.service_invalid_range" }),
		);
	});

	test("services refuse a null contract and an undefined implementation instead of registering them", () => {
		const host = createPluginTestHost();

		expect(() => host.services.provide(null as never, { answer: 42 })).toThrow(
			expect.objectContaining({ category: "validation", code: "plugin.service_invalid_id" }),
		);
		expect(() => host.services.provide({ id: "org.example.probe", version: "1.0.0" }, undefined)).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.service_contract_invalid",
				params: { id: "org.example.probe", version: "1.0.0" },
			}),
		);
		expect(host.services.list()).toEqual([]);
		expect(() => host.services.require("org.example.probe")).toThrow(
			expect.objectContaining({ category: "not_found", code: "plugin.service_missing" }),
		);
	});

	test("services answer missing, not incompatible, once every version is withdrawn", () => {
		const host = createPluginTestHost();
		const withdraw = host.services.provide({ id: "org.example.probe", version: "1.0.0" }, { answer: 42 });

		expect(host.services.require("org.example.probe")).toEqual({ answer: 42 });

		withdraw();

		expect(() => host.services.require("org.example.probe")).toThrow(
			expect.objectContaining({
				category: "not_found",
				code: "plugin.service_missing",
				params: { id: "org.example.probe" },
			}),
		);
	});

	test("services incompatible refusal carries the requested range", () => {
		const host = createPluginTestHost();
		host.services.provide({ id: "org.example.probe", version: "1.0.0" }, { answer: 42 });

		expect(() => host.services.require("org.example.probe", "^2.0.0")).toThrow(
			expect.objectContaining({
				category: "validation",
				code: "plugin.service_incompatible",
				params: { id: "org.example.probe", range: "^2.0.0" },
			}),
		);
	});

	test("a v2 manifest grants nothing by default while undeclared capabilities refuse first", async () => {
		const host = createPluginManifestTestHost({ apiVersion: 2, capabilities: ["storage"] });

		expect(host.declaresCapability("storage")).toBe(true);
		expect(host.hasCapability("storage")).toBe(false);
		await expect(host.storage.set("k", 1)).rejects.toMatchObject({
			category: "validation",
			code: "plugin.capability_not_granted",
			params: { capability: "storage" },
		});
		await expect(host.markers.list("mf-1")).rejects.toMatchObject({
			category: "validation",
			code: "plugin.capability_undeclared",
			params: { capability: "markers" },
		});
		expect(() => host.useCapability("storage")).toThrow(expect.objectContaining({ code: "plugin.capability_not_granted" }));
	});

	test("explicit grants and the legacy flag decide which declared capabilities run", async () => {
		const granted = createPluginTestHost({
			manifest: { apiVersion: 2, capabilities: ["storage", "markers"] },
			capabilities: { granted: ["storage"] },
		});
		expect(granted.hasCapability("storage")).toBe(true);
		expect(granted.hasCapability("markers")).toBe(false);
		await granted.storage.set("k", 1);
		await expect(granted.markers.list("mf-1")).rejects.toMatchObject({
			code: "plugin.capability_not_granted",
			params: { capability: "markers" },
		});

		const denied = createPluginTestHost({ capabilities: { declared: ["storage"], granted: [] } });
		await expect(denied.storage.set("k", 1)).rejects.toMatchObject({ code: "plugin.capability_not_granted" });

		const legacy = createPluginTestHost({ capabilities: { declared: ["storage"], granted: [], legacyGrant: true } });
		expect(legacy.hasCapability("storage")).toBe(true);
		await legacy.storage.set("k", 1);

		// A v1 manifest auto-grants its declarations, as the server does.
		const v1 = createPluginManifestTestHost({ apiVersion: 1, capabilities: ["storage"] });
		expect(v1.hasCapability("storage")).toBe(true);
		await v1.storage.set("k", 1);

		// Opting into grants without a manifest turns enforcement on just the same.
		await expect(
			createPluginTestHost({ capabilities: { declared: ["storage"], granted: ["markers"] } }).storage.set("k", 1),
		).rejects.toMatchObject({
			code: "plugin.capability_not_granted",
		});
	});

	test("http.fetch enforces the declared hosts with the server's scheme, port and subdomain matching", async () => {
		const host = createPluginTestHost({
			http: { hosts: ["https://api.example.com:8443", "example.org"], responders: [() => ({ status: 200, body: "ok" })] },
		});

		expect((await host.http.fetch("https://api.example.com:8443/items")).status).toBe(200);
		expect((await host.http.fetch("https://sub.example.org/items")).status).toBe(200);
		await expect(host.http.fetch("https://api.example.com/items")).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.http.host_not_declared",
			params: { host: "api.example.com" },
		});
		await expect(host.http.fetch("http://sub.example.org/items")).resolves.toMatchObject({ status: 200 });
		await expect(host.http.fetch("https://other.example.net/items")).rejects.toMatchObject({
			code: "plugin.http.host_not_declared",
			params: { host: "other.example.net" },
		});
		// Denied attempts are recorded, like every other fetch.
		expect(host.httpRequests.map((request) => request.url)).toContain("https://other.example.net/items");
	});

	test("http.fetch host enforcement derives from the manifest version like the server", async () => {
		const responders = [() => ({ status: 200, body: "ok" })];

		// A v2 manifest without hosts grants none (the capability is granted explicitly here).
		const v2 = createPluginManifestTestHost(
			{ apiVersion: 2, capabilities: ["httpFetch"] },
			{ capabilities: { granted: ["httpFetch"] }, http: { responders } },
		);
		await expect(v2.http.fetch("https://api.example.com/")).rejects.toMatchObject({ code: "plugin.http.host_not_declared" });

		// An explicit empty list grants nothing even without a manifest.
		const empty = createPluginTestHost({ http: { hosts: [], responders } });
		await expect(empty.http.fetch("https://api.example.com/")).rejects.toMatchObject({ code: "plugin.http.host_not_declared" });

		// A v1 manifest (or no manifest at all) keeps the unrestricted legacy path.
		const v1 = createPluginManifestTestHost({ apiVersion: 1, capabilities: ["httpFetch"] }, { http: { responders } });
		expect((await v1.http.fetch("https://anything.example.net/")).status).toBe(200);
	});

	test("http.fetch enforces the per-minute quota on the injected clock and spends it before responders", async () => {
		let current = Date.parse("2026-01-01T00:00:00.000Z");
		const host = createPluginTestHost({
			now: () => current,
			http: { requestsPerMinute: 2, responders: [() => ({ status: 200, body: "ok" })] },
		});

		await host.http.fetch("https://api.example.com/a");
		await host.http.fetch("https://api.example.com/b");
		await expect(host.http.fetch("https://api.example.com/c")).rejects.toMatchObject({
			category: "too_many_requests",
			code: "plugin.http.rate_limited",
			params: { plugin: "test-plugin", max: 2, retryAfterSeconds: 60 },
		});

		current += 60_000;
		expect((await host.http.fetch("https://api.example.com/d")).status).toBe(200);

		// The manifest quota derives the same budget for a manifest host.
		const fromManifest = createPluginManifestTestHost(
			{ apiVersion: 2, capabilities: ["httpFetch"], hosts: ["api.example.com"], quotas: { httpRequestsPerMinute: 1 } },
			{ capabilities: { granted: ["httpFetch"] }, http: { responders: [() => ({ status: 200, body: "ok" })] } },
		);
		await fromManifest.http.fetch("https://api.example.com/a");
		await expect(fromManifest.http.fetch("https://api.example.com/b")).rejects.toMatchObject({
			code: "plugin.http.rate_limited",
			params: { max: 1 },
		});
	});

	test("http.fetch defaults to 60 requests per minute when neither options nor the manifest set a quota", async () => {
		let current = Date.parse("2026-01-01T00:00:00.000Z");
		const host = createPluginManifestTestHost(
			{ apiVersion: 1, capabilities: ["httpFetch"], hosts: ["api.example.com"] },
			{ now: () => current, http: { responders: [() => ({ status: 200, body: "ok" })] } },
		);

		for (let index = 0; index < 60; index += 1) {
			expect((await host.http.fetch(`https://api.example.com/${index}`)).status).toBe(200);
		}
		await expect(host.http.fetch("https://api.example.com/over")).rejects.toMatchObject({
			category: "too_many_requests",
			code: "plugin.http.rate_limited",
			params: { plugin: "test-plugin", max: 60, retryAfterSeconds: 60 },
		});

		current += 60_000;
		expect((await host.http.fetch("https://api.example.com/next")).status).toBe(200);
	});

	test("an explicit option quota overrides the manifest HTTP quota", async () => {
		let current = Date.parse("2026-01-01T00:00:00.000Z");
		const host = createPluginManifestTestHost(
			{ apiVersion: 2, capabilities: ["httpFetch"], hosts: ["api.example.com"], quotas: { httpRequestsPerMinute: 1 } },
			{
				capabilities: { granted: ["httpFetch"] },
				now: () => current,
				http: { requestsPerMinute: 3, responders: [() => ({ status: 200, body: "ok" })] },
			},
		);

		for (let index = 0; index < 3; index += 1) {
			expect((await host.http.fetch(`https://api.example.com/${index}`)).status).toBe(200);
		}
		await expect(host.http.fetch("https://api.example.com/over")).rejects.toMatchObject({
			category: "too_many_requests",
			code: "plugin.http.rate_limited",
			params: { plugin: "test-plugin", max: 3, retryAfterSeconds: 60 },
		});

		current += 60_000;
		expect((await host.http.fetch("https://api.example.com/next")).status).toBe(200);
	});

	test("the shared request context scopes profile policies and history like the server", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["historyRead", "profilePolicy"] });
		host.profilePolicies.defineRule({ key: "cap", type: "boolean", default: true });
		host.setHistoryEntries([
			{
				mediaFileId: "mf-1",
				metadataId: "md-1",
				profileId: "profile-1",
				watchedAt: "2026-01-01T00:00:00Z",
				position: 5,
				duration: 10,
				completed: false,
			},
		]);
		const history = host.history;
		if (!history) throw new Error("history capability was not created");

		// Background (no context): policy reads are trusted, history refuses.
		expect((await host.profilePolicies.getForProfile("profile-1")).rules["plugin.test-plugin.cap"]).toBe(true);
		expect((await host.profilePolicies.getForProfile("profile-2")).rules["plugin.test-plugin.cap"]).toBe(true);
		await expect(history.read({})).rejects.toMatchObject({ code: "plugin.history_context_required" });

		host.setRequestContext({ profileId: "profile-1", user: { id: "u-1", role: "user" } });
		expect((await host.profilePolicies.getForProfile("profile-1")).rules["plugin.test-plugin.cap"]).toBe(true);
		await expect(host.profilePolicies.getForProfile("profile-2")).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.profile_policy_profile_forbidden",
		});
		expect(await history.read({ profileId: "profile-1" })).toHaveLength(1);
		await expect(history.read({ profileId: "profile-2" })).rejects.toMatchObject({ code: "plugin.history_profile_forbidden" });

		// A public request has no profile to act for, for either capability.
		host.setRequestContext({ user: { id: "", role: "public" }, isPublic: true });
		await expect(host.profilePolicies.getForProfile("profile-1")).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.profile_policy_context_required",
		});
		await expect(history.read({})).rejects.toMatchObject({ code: "plugin.history_context_required" });

		// A profile without a user is not a profile-bound policy request either.
		host.setRequestContext({ profileId: "profile-1" });
		await expect(host.profilePolicies.getForProfile("profile-1")).rejects.toMatchObject({ code: "plugin.profile_policy_context_required" });
		// The legacy profile-only binding still scopes history, as it did before.
		expect(await history.read({})).toHaveLength(1);

		host.setRequestContext(undefined);
		expect((await host.profilePolicies.getForProfile("profile-2")).rules["plugin.test-plugin.cap"]).toBe(true);
		await expect(history.read({})).rejects.toMatchObject({ code: "plugin.history_context_required" });

		// The alias sets and clears only the profile of the shared context.
		host.setRequestProfile("profile-1");
		expect(await history.read({})).toHaveLength(1);
		host.setRequestProfile(undefined);
		await expect(history.read({})).rejects.toMatchObject({ code: "plugin.history_context_required" });
	});

	test("callRoute binds the request context for its handler and restores it afterwards", async () => {
		const host = createPluginTestHost({ declaredCapabilities: ["historyRead", "profilePolicy", "httpRoute"] });
		host.profilePolicies.defineRule({ key: "cap", type: "boolean", default: true });
		host.setHistoryEntries([
			{
				mediaFileId: "mf-1",
				metadataId: "md-1",
				profileId: "profile-1",
				watchedAt: "2026-01-01T00:00:00Z",
				position: 5,
				duration: 10,
				completed: false,
			},
		]);
		const history = host.history;
		if (!history) throw new Error("history capability was not created");
		await host.routes.register(
			route({
				method: "GET",
				path: "/mine",
				access: "user",
				handler: async () =>
					ok({
						watched: (await history.read({})).length,
						cap: (await host.profilePolicies.getForProfile("profile-1")).rules["plugin.test-plugin.cap"],
					}),
			}),
		);

		const result = await host.callRoute("GET", "/mine", { user: { id: "u-1", role: "user", profileId: "profile-1" } });
		expect(result.body).toEqual({ watched: 1, cap: true });
		// The manual (background) binding is back once the handler returns.
		await expect(history.read({})).rejects.toMatchObject({ code: "plugin.history_context_required" });
	});

	test("runJob reports the requested attempt clamped to the server retry range", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({ name: "attempts", handler: async (job: PluginJobContext) => job.attempt });

		expect(await host.runJob("attempts", null)).toBe(1);
		expect(await host.runJob("attempts", null, { attempt: 3 })).toBe(3);
		expect(await host.runJob("attempts", null, { attempt: 0 })).toBe(1);
		expect(await host.runJob("attempts", null, { attempt: 999 })).toBe(25);
		await expect(host.runJob("attempts", null, { attempt: Number.NaN })).rejects.toMatchObject({
			category: "validation",
			code: "plugin.job_options_invalid",
			params: { plugin: "test-plugin", option: "attempt", value: "NaN" },
		});
	});

	test("job registration and enqueue clamp attempts and validate backoff like the server", async () => {
		const host = createPluginTestHost();
		const registration = await host.jobs.register({
			name: "retrying",
			options: { attempts: 999, backoff: { type: "fixed", delayMs: 1500.9 } },
			handler: async () => "ok",
		});

		expect(host.registeredJobs[0]?.options).toEqual({ attempts: 25, backoff: { type: "fixed", delayMs: 1500 } });

		const handle = await registration.enqueue(null, { attempts: 999, backoff: { type: "exponential", delayMs: -5 } });
		expect(typeof handle.operationId).toBe("string");
		expect(handle.operationId?.length ?? 0).toBeGreaterThan(0);
		expect(host.enqueuedJobs[0]?.options).toEqual({
			attempts: 25,
			backoff: { type: "exponential", delayMs: 0 },
			operationId: handle.operationId,
		});
		await expect(registration.enqueue(null, { attempts: Number.NaN })).rejects.toMatchObject({
			code: "plugin.job_options_invalid",
			params: { plugin: "test-plugin", option: "attempts", value: "NaN" },
		});
		expect(() =>
			host.jobs.register({
				name: "bad-backoff",
				options: { backoff: { type: "random", delayMs: 10 } as unknown as { type: "fixed"; delayMs: number } },
				handler: async () => "ok",
			}),
		).toThrow(
			expect.objectContaining({
				code: "plugin.job_options_invalid",
				params: { plugin: "test-plugin", option: "backoff.type", value: "random" },
			}),
		);
		await expect(registration.enqueue(null, { backoff: { type: "fixed", delayMs: Number.POSITIVE_INFINITY } })).rejects.toMatchObject({
			code: "plugin.job_options_invalid",
			params: { option: "backoff.delayMs" },
		});
	});

	test("runJobWithRetries records attempts and would-be delays without sleeping", async () => {
		const host = createPluginTestHost();
		const seen: number[] = [];
		await host.jobs.register({
			name: "flaky",
			options: { attempts: 3, backoff: { type: "exponential", delayMs: 1000 } },
			handler: (job: PluginJobContext) => {
				seen.push(job.attempt);
				if (job.attempt < 3) throw new Error(`fail ${job.attempt}`);

				return `ok-${job.attempt}`;
			},
		});

		const result = await host.runJobWithRetries("flaky", null);
		expect(seen).toEqual([1, 2, 3]);
		expect(result).toEqual({ attemptsRun: [1, 2, 3], results: ["ok-3"], delaysMs: [1000, 2000] });
	});

	test("runJobWithRetries returns the final failure and honors option overrides and a start attempt", async () => {
		const host = createPluginTestHost();
		await host.jobs.register({
			name: "broken",
			options: { attempts: 1 },
			handler: () => {
				throw new Error("always broken");
			},
		});

		const exhausted = await host.runJobWithRetries("broken", null, { attempts: 2, backoff: { type: "fixed", delayMs: 250 } });
		expect(exhausted.attemptsRun).toEqual([1, 2]);
		expect(exhausted.delaysMs).toEqual([250]);
		expect(exhausted.results).toEqual([]);
		expect(exhausted.error).toBeInstanceOf(Error);
		expect((exhausted.error as Error).message).toBe("always broken");

		const late = await host.runJobWithRetries("broken", null, { attempts: 3, attempt: 2, backoff: { type: "exponential", delayMs: 1000 } });
		expect(late.attemptsRun).toEqual([2, 3]);
		expect(late.delaysMs).toEqual([2000]);

		await expect(host.runJobWithRetries("broken", null, { attempts: Number.NaN })).rejects.toMatchObject({
			code: "plugin.job_options_invalid",
		});
	});

	test("a route called without a user is an explicit anonymous caller, never a fabricated one", async () => {
		const host = createPluginTestHost();
		const calls: string[] = [];
		await host.routes.register(
			route({
				method: "GET",
				path: "/me",
				access: "user",
				handler: ({ user }) => {
					calls.push("me");

					return ok(user);
				},
			}),
		);
		await host.routes.register(
			route({
				method: "GET",
				path: "/open",
				access: "public",
				handler: ({ user, isPublic }) => {
					calls.push("open");

					return ok({ user, isPublic });
				},
			}),
		);

		await expect(host.callRoute("GET", "/me")).rejects.toMatchObject({ code: "plugin.route_forbidden" });
		await expect(host.callRoute("GET", "/me", { user: { id: "", role: "user" } })).rejects.toMatchObject({
			code: "plugin.route_forbidden",
		});
		expect(calls).toEqual([]);

		expect(await host.callRoute("GET", "/open")).toEqual({
			status: 200,
			headers: {},
			body: { user: { id: "", role: "public" }, isPublic: true },
		});
		expect(calls).toEqual(["open"]);
	});

	test("flush waits for detached marker emissions that are still in flight", async () => {
		const host = hostWithMediaFile();
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let seen = false;
		host.events.on("media.markers.updated", async () => {
			await gate;
			seen = true;
		});

		await host.markers.set("mf-1", [{ type: "intro", startSeconds: 0, endSeconds: 5 }]);
		expect(seen).toBe(false);

		const flushing = host.flush();
		release();
		await flushing;
		expect(seen).toBe(true);
	});

	test("dispose detaches subscriptions, disposes entities once and refuses later calls", async () => {
		const host = hostWithMediaFile();
		const disposed: string[] = [];
		await host.providers.register(
			fakeProvider({
				id: "p1",
				dispose: () => {
					disposed.push("provider");
				},
			}),
		);
		await host.subtitles.register(
			fakeSubtitleProvider({
				id: "s1",
				dispose: () => {
					disposed.push("subtitle");
					throw new Error("subtitle dispose failed");
				},
			}),
		);
		await host.media.registerAnalyzer({
			id: "a1",
			name: "A1",
			version: "1",
			analyze: () => undefined,
			dispose: () => {
				disposed.push("analyzer");
			},
		});
		await host.jobs.register({ name: "sync", handler: async () => "ok" });
		let events = 0;
		host.events.on("media.markers.updated", () => {
			events++;
		});

		await host.dispose();

		// Reverse order, and the throwing subtitle disposal does not stop the rest.
		expect(disposed).toEqual(["analyzer", "subtitle", "provider"]);
		expect(host.logs).toContainEqual(expect.objectContaining({ level: "error", message: "Plugin capability disposal failed" }));

		await host.dispose();
		expect(disposed).toEqual(["analyzer", "subtitle", "provider"]);

		await expect(host.storage.set("k", 1)).rejects.toMatchObject({
			category: "forbidden",
			code: "plugin.scope_disposed",
			params: { capability: "storage" },
		});
		expect(() => host.useCapability("storage")).toThrow(expect.objectContaining({ code: "plugin.scope_disposed" }));
		expect(() => host.events.on("media.markers.updated", () => undefined)).toThrow(
			expect.objectContaining({ code: "plugin.scope_disposed" }),
		);
		await expect(host.callRoute("GET", "/missing")).rejects.toMatchObject({ code: "plugin.scope_disposed" });
		await expect(host.runJob("sync", null)).rejects.toMatchObject({ code: "plugin.scope_disposed", params: { capability: "jobs" } });
		await expect(host.runBeforeSeek({ sessionId: "s-1", position: 1 })).rejects.toMatchObject({ code: "plugin.scope_disposed" });

		// Detached subscriptions no longer deliver.
		await host.emit("media.markers.updated", { mediaFileId: "mf-1", markerCount: 1 });
		expect(events).toBe(0);
	});

	test("dispose drains in-flight detached emissions before disposing entities", async () => {
		const host = hostWithMediaFile();
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let seen = false;
		const order: string[] = [];
		host.events.on("media.markers.updated", async () => {
			await gate;
			seen = true;
			order.push("event");
		});
		await host.providers.register(
			fakeProvider({
				id: "p1",
				dispose: () => {
					order.push("dispose");
				},
			}),
		);

		await host.markers.set("mf-1", [{ type: "intro", startSeconds: 0, endSeconds: 5 }]);
		const disposing = host.dispose();
		release();
		await disposing;

		expect(seen).toBe(true);
		expect(order).toEqual(["event", "dispose"]);
	});
});
