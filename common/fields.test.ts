import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { IsAssignable } from "../tests/helpers/is-assignable";
import { assertJoinedPaths, defineFields } from "./fields";

interface Row {
	id: string;
	title: string;
	genres: Array<{ id: string; name: string }>;
}

const builtRoot = join(fileURLToPath(new URL(".", import.meta.url)), "..", "dist", "common");
const built = existsSync(join(builtRoot, "fields.mjs"));

describe("defineFields", () => {
	test("joins the requested paths into the exact literal mask", () => {
		expect(defineFields<Row>()("id", "genres.name")).toBe("id,genres.name");
		expect(defineFields<Row>()()).toBe("");
	});

	test("assertJoinedPaths narrows a plain string to the joined literal", () => {
		const value: string = ["id", "title"].join(",");
		assertJoinedPaths<["id", "title"]>(value);

		const probes: [IsAssignable<typeof value, "id,title">, IsAssignable<"id,title", typeof value>] = [true, true];
		expect(probes).toEqual([true, true]);
		expect(value).toBe("id,title");
	});
});

describe.skipIf(!built)("built common/fields entry", () => {
	test("imports the built runtime and stays free of server code", async () => {
		const entry = join(builtRoot, "fields.mjs");
		const mod: unknown = await import(pathToFileURL(entry).href);

		expect(typeof mod).toBe("object");
		if (typeof mod !== "object" || mod === null) throw new Error("built fields entry is not an object");

		const runtime = mod as Record<string, unknown>;
		expect(Object.keys(runtime).toSorted()).toEqual(["assertJoinedPaths", "defineFields"]);

		const builtDefineFields = runtime.defineFields as typeof defineFields;
		expect(builtDefineFields<Row>()("id", "genres.name")).toBe("id,genres.name");
		expect(typeof runtime.assertJoinedPaths).toBe("function");

		for (const file of ["fields.mjs", "fields.cjs", "contract/fields.mjs", "contract/fields.cjs"]) {
			const source = readFileSync(join(builtRoot, file), "utf8");
			expect(source, file).not.toContain("@sinclair/typebox");
			expect(source, file).not.toContain("elysia");
			expect(source, file).not.toContain("node:");
		}
	});
});
