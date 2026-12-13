import { defineConfig } from "tsdown";

export default defineConfig({
	entry: [
		"./index.ts",
		"./client/index.ts",
		"./client/core/utils.ts",
		"./common/index.ts",
		"./common/admin.ts",
		"./common/discovery.ts",
		"./common/images.ts",
		"./common/playback.ts",
		"./common/provider.types.ts",
		"./common/providers.ts",
		"./common/stream.ts",
		"./plugin/index.ts",
		"./plugin/types.ts",
		"./ui/index.ts",
		"./ui/schema.ts",
		"./testing/index.ts",
	],
	outDir: "./dist",
	format: ["esm", "cjs"],
	target: "ESNEXT",
	tsconfig: "./tsconfig.json",
	clean: true,
	minify: "dce-only",
	unbundle: true,
	dts: {
		sourcemap: false,
	},
	exports: false,
});
