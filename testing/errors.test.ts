import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ERROR_CODES, isErrorCode } from "../common/errors";

/** Every non-test source file under `testing/`, recursively. */
function testingSources(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return testingSources(path);
		return entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
	});
}

/**
 * The literal error codes the test host can emit: `fail(category, code, …)` and
 * direct `PluginTestHostError(category, code, …)` sites, plus the literal codes
 * handed to the `assertKnownMediaFile` / `assertEntityRegistrable` helpers
 * (forwarded into `fail`) and the `assertKnownMediaFile` default.
 */
function emittedCodes(): Set<string> {
	const codes = new Set<string>();
	for (const file of testingSources(import.meta.dir)) {
		const source = readFileSync(file, "utf8");
		for (const pattern of [
			/\bfail\(\s*"[^"]+"\s*,\s*"([^"]+)"/gs,
			/PluginTestHostError\(\s*"[^"]+"\s*,\s*"([^"]+)"/gs,
			/assert(?:KnownMediaFile|EntityRegistrable)\([^;\n]*?,\s*"([^"]+)"/g,
			/assertKnownMediaFile\([^)]*?code\s*=\s*"([^"]+)"/g,
		]) {
			for (const match of source.matchAll(pattern)) {
				if (match[1] !== undefined) codes.add(match[1]);
			}
		}
	}

	return codes;
}

describe("test host error codes", () => {
	test("every code the test host emits is catalogued in ERROR_CODES", () => {
		const codes = emittedCodes();

		// Anti-vacuous guards: the scan must actually reach the host sources.
		expect(codes.has("plugin.job_options_invalid")).toBe(true);
		expect(codes.has("plugin.test_host_unsupported")).toBe(true);
		expect(codes.has("artifact.not_found")).toBe(true);
		expect(Object.keys(ERROR_CODES).length).toBeGreaterThan(0);

		const missing = [...codes].filter((code) => !isErrorCode(code)).toSorted();
		expect(missing).toEqual([]);
	});
});
