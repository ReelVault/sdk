import { describe, expect, test } from "bun:test";

import { API_CONTRACT_VERSION as PUBLIC_API_CONTRACT_VERSION } from "@sdk/common";
import { Value } from "@sinclair/typebox/value";

import { HealthResponseSchema } from "../health";
import { ServerInfoSchema } from "./actions";
import { API_CONTRACT_VERSION } from "./version";

/** The SDK-owned identity of the current HTTP contract: one constant, never derived from a package version. */

const CONTRACT_VERSION_PATTERN = /^\d+\.\d+\.0$/;
const CONTRACT_PATCH = /\.0$/;

/** The one hand-written pin of this file: a contract bump edits this literal and nothing else. */
const PINNED_CONTRACT_VERSION = "1.7.0" as const;

/** The server's existing derivation (major.minor.0 of its package version), kept here only as the alignment guard the server can run against the constant. */
function contractVersionOf(packageVersion: string): string {
	const [major, minor] = packageVersion.split(".");
	return `${major}.${minor}.0`;
}

describe("API contract version", () => {
	test("is the pinned contract, in major.minor.0 form", () => {
		const pinned: typeof PINNED_CONTRACT_VERSION = API_CONTRACT_VERSION;

		expect(pinned).toBe(PINNED_CONTRACT_VERSION);
		expect(API_CONTRACT_VERSION).toMatch(CONTRACT_VERSION_PATTERN);
		expect(CONTRACT_VERSION_PATTERN.test(PINNED_CONTRACT_VERSION.replace(CONTRACT_PATCH, ""))).toBe(false);
		expect(CONTRACT_VERSION_PATTERN.test(PINNED_CONTRACT_VERSION.replace(CONTRACT_PATCH, ".1"))).toBe(false);
		expect(CONTRACT_VERSION_PATTERN.test(`v${PINNED_CONTRACT_VERSION}`)).toBe(false);
	});

	test("the deep module and the public common entry export the same constant", () => {
		expect(PUBLIC_API_CONTRACT_VERSION).toBe(API_CONTRACT_VERSION);
	});

	test("a server package version aligns only when it derives to this contract", () => {
		const [major = "", minor = ""] = API_CONTRACT_VERSION.split(".");

		expect(contractVersionOf(API_CONTRACT_VERSION)).toBe(API_CONTRACT_VERSION);
		expect(contractVersionOf(`${major}.${minor}.3`)).toBe(API_CONTRACT_VERSION);
		expect(contractVersionOf(`${major}.${Number(minor) - 1}.1`)).not.toBe(API_CONTRACT_VERSION);
		expect(contractVersionOf(`${major}.${Number(minor) + 1}.0`)).not.toBe(API_CONTRACT_VERSION);
	});

	test("GET /server describes the current contract and GET /health the oldest still answered", () => {
		const server: { version: string; apiContractVersion: string; minWebVersion: string; status: string } = {
			version: API_CONTRACT_VERSION,
			apiContractVersion: API_CONTRACT_VERSION,
			minWebVersion: API_CONTRACT_VERSION,
			status: "ok",
		};

		expect(Value.Check(ServerInfoSchema, server)).toBe(true);
		expect(ServerInfoSchema.properties.apiContractVersion.description).toContain("current");
		expect(ServerInfoSchema.properties.apiContractVersion.description).toContain("GET /health");
		expect(ServerInfoSchema.properties.minWebVersion.description).toContain("oldest API contract");
		expect(ServerInfoSchema.properties.minWebVersion.description).toContain("GET /health");
		expect(ServerInfoSchema.properties.minWebVersion.description).not.toContain("web client");

		expect(HealthResponseSchema.properties.apiContractVersion.description).toContain("oldest");
		expect(HealthResponseSchema.properties.apiContractVersion.description).toContain("GET /server");
	});
});
