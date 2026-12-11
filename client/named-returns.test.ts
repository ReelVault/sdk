import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RESOURCES_DIR = join(import.meta.dir, "resources");
const ANONYMOUS_RETURN = /Promise<\s*\{/;

/** A client method returns a named, exported type: a consumer can import it, and the contract names what the server sends. */
describe("client resource return types", () => {
	test("no method returns an anonymous object type", () => {
		const offenders: string[] = [];
		for (const name of readdirSync(RESOURCES_DIR)) {
			if (!name.endsWith(".ts") || name.endsWith(".test.ts")) continue;
			const lines = readFileSync(join(RESOURCES_DIR, name), "utf8").split("\n");
			for (const [index, line] of lines.entries()) {
				if (ANONYMOUS_RETURN.test(line)) offenders.push(`${name}:${index + 1}`);
			}
		}

		expect(offenders).toEqual([]);
	});
});
