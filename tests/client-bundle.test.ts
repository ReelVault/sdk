import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const SDK_ROOT = join(import.meta.dir, "..");
const SERVER_ONLY_SOURCES = ["node_modules/elysia/", "node_modules/@sinclair/typebox/"];

/** Modules whose plain values (limits, value lists, code formatting) the web UI reads at run time. */
const CLIENT_VALUE_MODULES = [
	"common/fields.ts",
	"common/playlists.constants.ts",
	"common/contract/filter-values.ts",
	"common/quick-connect.ts",
	"common/images.ts",
];

async function bundledSources(modulePath: string): Promise<string[]> {
	const entry = "/virtual/entry.ts";
	const result = await Bun.build({
		entrypoints: [entry],
		files: { [entry]: `import * as client from ${JSON.stringify(join(SDK_ROOT, modulePath))};\nconsole.log(client);` },
		target: "browser",
		metafile: true,
	});

	if (!result.metafile) throw new Error(`Bun.build returned no metafile for ${modulePath}`);

	return Object.keys(result.metafile.inputs);
}

describe("modules a browser reads values from", () => {
	test.each(CLIENT_VALUE_MODULES)("%s bundles without the server framework", async (modulePath) => {
		const sources = await bundledSources(modulePath);

		expect(sources.filter((source) => SERVER_ONLY_SOURCES.some((server) => source.includes(server)))).toEqual([]);
	});
});
