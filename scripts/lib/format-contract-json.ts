import { join } from "node:path";

/** Format JSON with the repo's formatter config in memory; no file is written, including in `--check` mode. */
export function formatContractJson(json: string): string {
	const projectRoot = join(import.meta.dir, "..", "..");
	const formatter = Bun.spawnSync({
		cmd: [process.execPath, "fmt", "--no-script", "--stdin-filepath", "plugin-contract.json"],
		cwd: projectRoot,
		stdin: new TextEncoder().encode(json),
	});
	if (formatter.exitCode !== 0) {
		throw new Error(`bun fmt failed: ${new TextDecoder().decode(formatter.stderr).trim()}`);
	}
	return new TextDecoder().decode(formatter.stdout);
}
