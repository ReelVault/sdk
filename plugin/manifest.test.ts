import { describe, expect, test } from "bun:test";
import type { PluginManifest } from "./manifest";

// The negative assertions below are literal type probes: `bun run check-types`
// fails when a malformed value becomes assignable to a manifest field.
type IsAssignable<T, U> = [T] extends [U] ? true : false;

const v2Manifest = {
	id: "org.example.v2",
	name: "V2 plugin",
	version: "2.0.0",
	entry: "./index.ts",
	apiVersion: 2,
	isolation: "process",
	capabilities: ["httpFetch", "storage", "httpRoute"],
	permissions: [
		{ name: "httpFetch", reason: "Fetch artwork from example.com" },
		{ name: "storage", reason: "Cache fetched artwork locally" },
	],
	hosts: ["api.example.com", "cdn.example.com"],
	quotas: {
		storageBytes: 10_485_760,
		httpRequestsPerMinute: 60,
		cpuMsPerCall: 250,
		memoryBytes: 33_554_432,
	},
	checksum: "sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
	signature: "MEYCIQDH7p4vQ8kZ0sN1mP3xR5tY7uI9oA2bC4dE6fG8hJ0kLmN",
	minServerVersion: "1.4.0",
	description: "Manifest v2 fixture",
	homepage: "https://example.com/plugin",
	license: "MIT",
	csp: { "img-src": ["https://cdn.example.com"] },
} satisfies PluginManifest;

const v1Manifest: PluginManifest = {
	id: "org.example.v1",
	name: "V1 plugin",
	version: "1.0.0",
	entry: "./index.ts",
	capabilities: ["httpRoute", "storage"],
	minServerVersion: "1.3.0",
	description: "Manifest v1 fixture",
	csp: { "frame-src": ["https://www.youtube-nocookie.com"] },
};

describe("plugin manifest v2", () => {
	test("a v2 manifest keeps every declared field value", () => {
		expect(v2Manifest.apiVersion).toBe(2);
		expect(v2Manifest.isolation).toBe("process");
		expect(v2Manifest.capabilities).toEqual(["httpFetch", "storage", "httpRoute"]);
		expect(v2Manifest.permissions).toEqual([
			{ name: "httpFetch", reason: "Fetch artwork from example.com" },
			{ name: "storage", reason: "Cache fetched artwork locally" },
		]);
		expect(v2Manifest.hosts).toEqual(["api.example.com", "cdn.example.com"]);
		expect(v2Manifest.quotas).toEqual({
			storageBytes: 10_485_760,
			httpRequestsPerMinute: 60,
			cpuMsPerCall: 250,
			memoryBytes: 33_554_432,
		});
		expect(v2Manifest.checksum).toBe("sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
		expect(v2Manifest.signature).toBe("MEYCIQDH7p4vQ8kZ0sN1mP3xR5tY7uI9oA2bC4dE6fG8hJ0kLmN");
		expect(v2Manifest.minServerVersion).toBe("1.4.0");
		expect(v2Manifest.description).toBe("Manifest v2 fixture");
		expect(v2Manifest.homepage).toBe("https://example.com/plugin");
		expect(v2Manifest.license).toBe("MIT");
		expect(v2Manifest.csp).toEqual({ "img-src": ["https://cdn.example.com"] });
	});

	test("a v1 manifest without v2 fields keeps its existing values", () => {
		expect(v1Manifest.id).toBe("org.example.v1");
		expect(v1Manifest.name).toBe("V1 plugin");
		expect(v1Manifest.version).toBe("1.0.0");
		expect(v1Manifest.entry).toBe("./index.ts");
		expect(v1Manifest.capabilities).toEqual(["httpRoute", "storage"]);
		expect(v1Manifest.minServerVersion).toBe("1.3.0");
		expect(v1Manifest.description).toBe("Manifest v1 fixture");
		expect(v1Manifest.csp).toEqual({ "frame-src": ["https://www.youtube-nocookie.com"] });
		expect(v1Manifest.apiVersion).toBeUndefined();
		expect(v1Manifest.isolation).toBeUndefined();
		expect(v1Manifest.permissions).toBeUndefined();
		expect(v1Manifest.hosts).toBeUndefined();
		expect(v1Manifest.quotas).toBeUndefined();
		expect(v1Manifest.checksum).toBeUndefined();
		expect(v1Manifest.signature).toBeUndefined();
	});

	test("apiVersion accepts only the literal 2", () => {
		const v1: IsAssignable<1, NonNullable<PluginManifest["apiVersion"]>> = false;
		const v2: IsAssignable<2, NonNullable<PluginManifest["apiVersion"]>> = true;
		expect([v1, v2]).toEqual([false, true]);
	});

	test("isolation rejects every mode except in-process, process and wasm", () => {
		const sandbox: IsAssignable<"sandbox", NonNullable<PluginManifest["isolation"]>> = false;
		const inProcess: IsAssignable<"in-process", NonNullable<PluginManifest["isolation"]>> = true;
		expect([sandbox, inProcess]).toEqual([false, true]);
	});

	test("a permission without a reason fails the manifest type", () => {
		type Permission = NonNullable<PluginManifest["permissions"]>[number];
		const missingReason: IsAssignable<{ name: string }, Permission> = false;
		const withReason: IsAssignable<{ name: string; reason: string }, Permission> = true;
		expect([missingReason, withReason]).toEqual([false, true]);
	});

	test("quotas reject unknown keys and non-numeric values", () => {
		type Quotas = NonNullable<PluginManifest["quotas"]>;
		const unknownKey: "cpuMs" extends keyof Quotas ? true : false = false;
		const stringValue: IsAssignable<{ storageBytes: string }, Quotas> = false;
		const numericValue: IsAssignable<{ storageBytes: number }, Quotas> = true;
		expect([unknownKey, stringValue, numericValue]).toEqual([false, false, true]);
	});
});
