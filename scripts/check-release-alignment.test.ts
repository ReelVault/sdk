import { describe, expect, test } from "bun:test";

import { API_CONTRACT_VERSION } from "../common/contract/version";
import { changelogContractError, releaseAlignmentError } from "./check-release-alignment";

describe("release alignment", () => {
	test("a package release ships the contract of its major.minor", () => {
		expect(releaseAlignmentError("1.7.0", "1.7.0")).toBeNull();
		expect(releaseAlignmentError("1.7.3", "1.7.0")).toBeNull();
	});

	test("a package on another major.minor than the contract is refused", () => {
		expect(releaseAlignmentError("1.6.1", "1.7.0")).toContain("1.6.0");
		expect(releaseAlignmentError("1.8.0", "1.7.0")).toContain("1.8.0");
		expect(releaseAlignmentError("1.7.0", "1.8.0")).toContain("1.8.0");
	});

	test("a version that is not a plain X.Y.Z release is refused", () => {
		expect(releaseAlignmentError("1.7", "1.7.0")).toContain("X.Y.Z");
		expect(releaseAlignmentError("v1.7.0", "1.7.0")).toContain("X.Y.Z");
		expect(releaseAlignmentError("1.7.0-beta.1", "1.7.0")).toContain("X.Y.Z");
	});
});

describe("CHANGELOG contract heading", () => {
	test("the top heading names the contract", () => {
		expect(changelogContractError("# v1.7.0\n\n### Features\n", "1.7.0")).toBeNull();
		expect(changelogContractError("# v1.6.1\n\n# v1.6.0\n", "1.6.1")).toBeNull();
	});

	test("a top heading on another version is refused", () => {
		expect(changelogContractError("# v1.6.1\n", "1.7.0")).toContain("1.7.0");
		expect(changelogContractError("# v1.7.1\n", "1.7.0")).toContain("1.7.1");
	});

	test("a missing or malformed top heading is refused", () => {
		expect(changelogContractError("", "1.7.0")).toContain("no heading");
		expect(changelogContractError("# Changelog\n\n# v1.7.0\n", "1.7.0")).toContain("X.Y.Z");
		expect(changelogContractError("v1.7.0\n", "1.7.0")).toContain("no heading");
	});

	test("the repository CHANGELOG starts at the current contract", async () => {
		const changelog = await Bun.file(new URL("../CHANGELOG.md", import.meta.url)).text();

		expect(changelogContractError(changelog, API_CONTRACT_VERSION)).toBeNull();
	});
});
