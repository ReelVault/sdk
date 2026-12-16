import { API_CONTRACT_VERSION } from "../common/contract/version";
import pkg from "../package.json";

/**
 * A release states its version in more than one place, and they must agree:
 * `package.json` X.Y.Z ships the X.Y.0 HTTP contract, and the top CHANGELOG
 * heading names that same contract. `API_CONTRACT_VERSION`
 * (common/contract/version.ts) is the source of truth; nothing here repeats it
 * as a literal.
 */

const PACKAGE_VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;
const CHANGELOG_HEADING_PATTERN = /^# v(\d+\.\d+\.\d+)$/;

/** Why `packageVersion` does not ship `contractVersion`, or `null` when it does. */
export function releaseAlignmentError(packageVersion: string, contractVersion: string) {
	const match = PACKAGE_VERSION_PATTERN.exec(packageVersion);
	if (match === null) {
		return `package.json version "${packageVersion}" is not a plain X.Y.Z release version`;
	}

	const [, major = "", minor = ""] = match;
	const impliedContract = `${major}.${minor}.0`;
	if (impliedContract !== contractVersion) {
		return `package.json version ${packageVersion} ships API contract ${impliedContract}, but API_CONTRACT_VERSION is ${contractVersion}`;
	}

	return null;
}

/** Why the top CHANGELOG heading does not name `contractVersion`, or `null` when it does. */
export function changelogContractError(changelog: string, contractVersion: string) {
	const heading = changelog.split("\n").find((line) => line.startsWith("# "));
	if (heading === undefined) {
		return "CHANGELOG.md has no heading";
	}

	const match = CHANGELOG_HEADING_PATTERN.exec(heading);
	if (match === null) {
		return `CHANGELOG.md top heading "${heading}" is not "# vX.Y.Z"`;
	}

	const [, headingVersion = ""] = match;
	if (headingVersion !== contractVersion) {
		return `CHANGELOG.md top heading is "${heading}", but API_CONTRACT_VERSION is ${contractVersion}`;
	}

	return null;
}

if (import.meta.main) {
	const changelog = await Bun.file(new URL("../CHANGELOG.md", import.meta.url)).text();
	const problems = [
		releaseAlignmentError(pkg.version, API_CONTRACT_VERSION),
		changelogContractError(changelog, API_CONTRACT_VERSION),
	].filter((problem): problem is string => problem !== null);

	if (problems.length > 0) {
		console.error(`release alignment failed:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
		process.exit(1);
	}

	process.stdout.write(
		`release alignment ok: package ${pkg.version}, API contract ${API_CONTRACT_VERSION}, CHANGELOG v${API_CONTRACT_VERSION}\n`,
	);
}
