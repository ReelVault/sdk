import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isRecord } from "../common/type.utils";
import pkg from "../package.json";

const GITHUB_DIR = fileURLToPath(new URL("../.github/", import.meta.url));
const WORKFLOWS_DIR = join(GITHUB_DIR, "workflows");
const PINNED_ACTION = /^[^@\s]+@[0-9a-f]{40}$/;

async function parseYamlFile(path: string): Promise<Record<string, unknown>> {
	const parsed: unknown = Bun.YAML.parse(await readFile(path, "utf8"));
	if (!isRecord(parsed)) throw new Error(`${path} must be a mapping`);

	return parsed;
}

function collectActionUses(value: unknown, found: string[] = []): string[] {
	if (Array.isArray(value)) {
		for (const item of value) collectActionUses(item, found);
	} else if (isRecord(value)) {
		if (typeof value.uses === "string") found.push(value.uses);
		for (const nested of Object.values(value)) collectActionUses(nested, found);
	}

	return found;
}

describe("GitHub workflow hardening", () => {
	test("every external action is pinned to a full commit SHA", async () => {
		const files = (await readdir(WORKFLOWS_DIR)).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));
		expect(files.length).toBeGreaterThan(0);

		const unpinned: string[] = [];
		let external = 0;

		for (const file of files) {
			const workflow = await parseYamlFile(join(WORKFLOWS_DIR, file));
			for (const use of collectActionUses(workflow)) {
				if (use.startsWith("./")) continue;
				external++;
				if (!PINNED_ACTION.test(use)) unpinned.push(`${file}: ${use}`);
			}
		}

		expect(external).toBeGreaterThan(0);
		expect(unpinned).toEqual([]);
	});

	test("dependabot checks GitHub Actions weekly", async () => {
		const dependabot = await parseYamlFile(join(GITHUB_DIR, "dependabot.yml"));
		expect(dependabot.version).toBe(2);

		const updates = dependabot.updates;
		expect(Array.isArray(updates)).toBe(true);
		const match = Array.isArray(updates)
			? updates.find(
					(entry) =>
						isRecord(entry) &&
						entry["package-ecosystem"] === "github-actions" &&
						entry.directory === "/" &&
						isRecord(entry.schedule) &&
						entry.schedule.interval === "weekly",
				)
			: undefined;
		expect(match).toBeDefined();
	});

	test("the nightly workflow is independently scheduled and runs randomized isolated tests", async () => {
		const workflow = await parseYamlFile(join(WORKFLOWS_DIR, "nightly.yml"));
		const on = workflow.on;
		if (!isRecord(on)) throw new Error("nightly.yml on must be a mapping");

		expect(on.schedule).toBeDefined();
		expect(on.workflow_dispatch).toBeDefined();
		expect(on.push).toBeUndefined();
		expect(on.pull_request).toBeUndefined();
		expect(on.workflow_call).toBeUndefined();
		expect(pkg.scripts.test).toContain("--isolate");

		const text = await readFile(join(WORKFLOWS_DIR, "nightly.yml"), "utf8");
		expect(text).toContain("bun run test -- --randomize");
	});
});
