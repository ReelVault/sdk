import { describe, expect, test } from "bun:test";

import { isRecord } from "../common/type.utils";

type Mapping = Record<string, unknown>;

async function loadPublishWorkflow(): Promise<Mapping> {
	const text = await Bun.file(new URL("../.github/workflows/publish.yml", import.meta.url)).text();
	const parsed: unknown = Bun.YAML.parse(text);
	if (!isRecord(parsed)) throw new Error("publish.yml must be a mapping");

	return parsed;
}

function mapping(value: unknown, label: string): Mapping {
	if (!isRecord(value)) throw new Error(`${label} must be a mapping`);

	return value;
}

function list(value: unknown, label: string): unknown[] {
	if (!Array.isArray(value)) throw new Error(`${label} must be a list`);

	return value;
}

function publishJob(workflow: Mapping): Mapping {
	return mapping(mapping(workflow.jobs, "jobs").publish, "jobs.publish");
}

function publishSteps(workflow: Mapping): Mapping[] {
	return list(publishJob(workflow).steps, "jobs.publish.steps").map((step, index) => mapping(step, `steps[${index}]`));
}

function stepByName(steps: Mapping[], name: string): Mapping {
	const step = steps.find((entry) => entry.name === name);
	if (step === undefined) throw new Error(`missing step: ${name}`);

	return step;
}

function stepIndex(steps: Mapping[], name: string): number {
	const index = steps.findIndex((entry) => entry.name === name);
	if (index === -1) throw new Error(`missing step: ${name}`);

	return index;
}

function stringField(entry: Mapping, key: string, label: string): string {
	const value = entry[key];
	if (typeof value !== "string") throw new Error(`${label}.${key} must be a string`);

	return value;
}

describe("SDK publish workflow SBOM and attestations", () => {
	test("its publish job carries the attestation permissions without widening contents", async () => {
		const permissions = mapping(publishJob(await loadPublishWorkflow()).permissions, "permissions");

		expect(permissions.contents).toBe("read");
		expect(permissions["id-token"]).toBe("write");
		expect(permissions.attestations).toBe("write");
		expect(permissions["artifact-metadata"]).toBe("write");
	});

	test("it builds, generates a CycloneDX SBOM, packs and attests the tarball in order", async () => {
		const steps = publishSteps(await loadPublishWorkflow());
		const names = [
			"Build",
			"Generate CycloneDX SBOM",
			"Pack release tarball",
			"Attest build provenance",
			"Attest CycloneDX SBOM",
			"Stage on npm",
		];
		const indices = names.map((name) => stepIndex(steps, name));

		expect(indices).toEqual([...indices].toSorted((left, right) => left - right));
	});

	test("the SBOM step uses npm sbom for the runtime dependency tree", async () => {
		const sbom = stepByName(publishSteps(await loadPublishWorkflow()), "Generate CycloneDX SBOM");
		const run = stringField(sbom, "run", "sbom");

		expect(run).toContain("npm sbom --package-lock-only --sbom-format=cyclonedx --omit=dev");
		expect(run).toContain("artifacts/sdk.cdx.json");
	});

	test("the tarball carries SLSA provenance and its SBOM is attested with actions/attest", async () => {
		const steps = publishSteps(await loadPublishWorkflow());
		const packed = stringField(stepByName(steps, "Pack release tarball"), "run", "pack");
		const provenanceStep = stepByName(steps, "Attest build provenance");
		const sbomStep = stepByName(steps, "Attest CycloneDX SBOM");

		expect(packed).toContain("npm pack --ignore-scripts --pack-destination artifacts");
		expect(provenanceStep.uses).toBe("actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6");
		expect(sbomStep.uses).toBe("actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6");

		const provenanceWith = mapping(provenanceStep.with, "provenance.with");
		expect(provenanceWith["subject-path"]).toBe("artifacts/*.tgz");
		expect(provenanceWith["sbom-path"]).toBeUndefined();

		const sbomWith = mapping(sbomStep.with, "sbom.with");
		expect(sbomWith["subject-path"]).toBe("artifacts/*.tgz");
		expect(sbomWith["sbom-path"]).toBe("artifacts/sdk.cdx.json");
	});

	test("publishing skips lifecycle scripts so the attested tarball is not rebuilt", async () => {
		const stage = stepByName(publishSteps(await loadPublishWorkflow()), "Stage on npm");

		expect(stringField(stage, "run", "stage")).toBe("npm stage publish --ignore-scripts --provenance --access public");
	});

	test("tag-triggered publishes refuse commits that are not on main", async () => {
		const steps = publishSteps(await loadPublishWorkflow());
		const checkoutWith = mapping(stepByName(steps, "Checkout repository").with, "checkout.with");
		const ancestry = stringField(stepByName(steps, "Confirm tagged commit is on main"), "run", "ancestry");

		expect(checkoutWith["fetch-depth"]).toBe(0);
		expect(ancestry).toContain('git fetch --no-tags origin "+refs/heads/main:refs/remotes/origin/main"');
		expect(ancestry).toContain("git merge-base --is-ancestor HEAD origin/main");
	});
});
