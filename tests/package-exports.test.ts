import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import pkg from "../package.json";

/**
 * The published artifact, not the source tree, is the contract consumers
 * import: every module under a wildcard `exports` area must ship all four
 * files (ESM + CJS, runtime + declarations) at the path the wildcard maps it
 * to, and every explicit entry must resolve to files that exist. Run after
 * `bun run build`; without a build the suite skips this file (`dist/` is
 * gitignored), which is only a local-development courtesy: the CI and publish
 * workflows run this file sequentially after the build, and those steps are
 * the gate — a plain parallel `bun test` decides the skip by racing the build.
 */

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const built = existsSync(join(root, "dist/index.mjs"));

const AREAS = ["client", "common", "plugin", "testing", "ui"] as const;

function moduleEntries(dir: string): string[] {
	const entries: string[] = [];

	for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
		const path = join(dir, entry.name);

		if (entry.isDirectory()) {
			entries.push(...moduleEntries(path));
		} else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".d.ts")) {
			entries.push(path);
		}
	}

	return entries;
}

interface ExportTarget {
	import?: { types?: string; default?: string };
	require?: { types?: string; default?: string };
}

const exportsMap = pkg.exports as Record<string, ExportTarget | string>;

describe.skipIf(!built)("package exports vs built dist", () => {
	test("every wildcarded source module ships runtime and declarations at the mapped paths", () => {
		const missing: string[] = [];

		for (const area of AREAS) {
			const wildcard = exportsMap[`./${area}/*`];
			if (typeof wildcard !== "object" || wildcard === undefined) {
				missing.push(`./${area}/* is missing from package.json exports`);
				continue;
			}

			const targets = [wildcard.import?.types, wildcard.import?.default, wildcard.require?.types, wildcard.require?.default];
			for (const file of moduleEntries(area)) {
				const subpath = file.slice(area.length + 1, -3);

				for (const target of targets) {
					if (target === undefined) {
						missing.push(`${file}: wildcard ./${area}/* has no target`);
						continue;
					}

					const mapped = join(root, target.replace("*", subpath));
					if (!existsSync(mapped)) missing.push(`${file} -> ${target.replace("*", subpath)}`);
				}
			}
		}

		expect(missing).toEqual([]);
	});

	test("every explicit entry resolves to files that exist", () => {
		const missing: string[] = [];

		for (const [key, value] of Object.entries(exportsMap)) {
			if (key.includes("*") || key === "./package.json") continue;
			if (typeof value !== "object") continue;

			for (const target of [value.import?.types, value.import?.default, value.require?.types, value.require?.default]) {
				if (target === undefined) {
					missing.push(`${key}: entry has no target`);
					continue;
				}

				if (!existsSync(join(root, target))) missing.push(`${key} -> ${target}`);
			}
		}

		expect(missing).toEqual([]);
	});
});
