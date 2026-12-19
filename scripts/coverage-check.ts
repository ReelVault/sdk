/**
 * `bun run coverage` - runs the suite with each test file isolated and line
 * coverage, and fails when the measured share drops below the floor. The floor
 * is a ratchet against silent erosion, not a target: the suite was measured at
 * ~98% lines when the floor was set at 95, and the number moves with the code.
 *
 * Extra arguments are forwarded to `bun test`, so a focused run works without
 * the whole suite: `bun run coverage common/uuid.test.ts`.
 */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The share of covered lines, in percent, that the suite must keep. */
export const LINE_COVERAGE_FLOOR = 95;

export interface CoverageTotals {
	/** Instrumented lines in the lcov report. */
	lines: number;
	/** Lines executed at least once. */
	covered: number;
}

/** Sums the `DA:<line>,<hits>` records of an lcov report; Bun already leaves the test files out. */
export function parseLcov(lcov: string): CoverageTotals {
	let lines = 0;
	let covered = 0;
	for (const record of lcov.split("\n")) {
		if (!record.startsWith("DA:")) continue;
		const [, hits = "0"] = record.slice(3).split(",");
		lines += 1;
		if (Number(hits) > 0) covered += 1;
	}

	return { lines, covered };
}

/** Line coverage in percent; a report with no lines is 0, never a free pass. */
export function lineCoverage({ lines, covered }: CoverageTotals): number {
	return lines === 0 ? 0 : (covered / lines) * 100;
}

/** Whether the measured coverage keeps the floor. */
export function meetsFloor(totals: CoverageTotals): boolean {
	return lineCoverage(totals) >= LINE_COVERAGE_FLOOR;
}

async function main(): Promise<void> {
	const coverageDir = await mkdtemp(join(tmpdir(), "reelvault-sdk-coverage-"));
	try {
		const proc = Bun.spawn({
			cmd: [
				process.execPath,
				"test",
				"--isolate",
				"--coverage",
				"--coverage-reporter=lcov",
				`--coverage-dir=${coverageDir}`,
				...process.argv.slice(2),
			],
			stdout: "inherit",
			stderr: "inherit",
		});
		const code = await proc.exited;
		if (code !== 0) {
			console.error("The test suite failed - coverage was not measured.");
			process.exitCode = code;
			return;
		}

		const lcovPath = join(coverageDir, "lcov.info");
		if (!(await Bun.file(lcovPath).exists())) {
			console.error("No coverage records were written - nothing was measured.");
			process.exitCode = 1;
			return;
		}

		const totals = parseLcov(await readFile(lcovPath, "utf8"));
		const percentage = lineCoverage(totals);
		console.log(`Line coverage: ${percentage.toFixed(2)}% (${totals.covered}/${totals.lines} lines)`);
		if (!meetsFloor(totals)) {
			console.error(`Coverage ${percentage.toFixed(2)}% is below the ${LINE_COVERAGE_FLOOR}% floor.`);
			process.exitCode = 1;
		}
	} finally {
		await rm(coverageDir, { recursive: true, force: true });
	}
}

if (import.meta.main) await main();
