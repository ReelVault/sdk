import { describe, expect, test } from "bun:test";

import { ERROR_CODES } from "../common/errors";
import type { PluginServiceErrorCode } from "./services";
import {
	compareServiceVersions,
	isValidServiceId,
	isValidServiceRange,
	isValidServiceVersion,
	matchesServiceRange,
	parseServiceVersion,
	PluginServiceError,
} from "./services";

describe("service contract ids", () => {
	test("accepts lowercase dotted segments with internal hyphens and digits", () => {
		for (const id of ["org.reelvault.test.kitchen-sink.probe", "probe", "a2.b-3.c", "kitchen-sink"]) {
			expect(isValidServiceId(id)).toBe(true);
		}
	});

	test("rejects leading dots, empty segments, trailing hyphens and uppercase", () => {
		for (const id of [".foo", "foo..bar", "foo-", "Foo", "foo.-bar", "foo.bar-", "", "foo_bar"]) {
			expect(isValidServiceId(id)).toBe(false);
		}
	});

	test("rejects values that are not strings instead of coercing them", () => {
		for (const id of [null, undefined, 42, { toString: () => "a.b" }]) {
			expect(isValidServiceId(id as never)).toBe(false);
		}
	});
});

describe("semantic version matching", () => {
	test("accepts exact versions and caret ranges only", () => {
		expect(isValidServiceVersion("1.2.3")).toBe(true);
		expect(isValidServiceVersion("v1.2.3-beta.1+build.2")).toBe(true);
		expect(isValidServiceVersion("1.2")).toBe(false);
		expect(isValidServiceVersion("latest")).toBe(false);
		expect(isValidServiceVersion("1.2.3-01")).toBe(false);
		expect(isValidServiceVersion("01.2.3")).toBe(false);
		expect(isValidServiceVersion("1.02.3")).toBe(false);
		expect(isValidServiceVersion("1.2.03")).toBe(false);
		expect(isValidServiceVersion("v01.2.3")).toBe(false);
		expect(parseServiceVersion("01.2.3")).toBeUndefined();
		expect(isValidServiceVersion("0.2.3")).toBe(true);

		expect(isValidServiceRange(undefined)).toBe(true);
		expect(isValidServiceRange("1.2.3")).toBe(true);
		expect(isValidServiceRange("^1.2.3")).toBe(true);
		expect(isValidServiceRange("~1.2.3")).toBe(false);
		expect(isValidServiceRange(">=1.2.3")).toBe(false);
		expect(isValidServiceRange("")).toBe(false);
	});

	test("exact ranges compare semantic precedence, not strings", () => {
		expect(matchesServiceRange("1.2.3", "1.2.3")).toBe(true);
		expect(matchesServiceRange("v1.2.3+build.7", "1.2.3")).toBe(true);
		expect(matchesServiceRange("1.2.3", "1.2.4")).toBe(false);
		expect(matchesServiceRange("2.0.0-beta.1", "2.0.0-beta.1")).toBe(true);
		expect(matchesServiceRange("2.0.0-beta.2", "2.0.0-beta.1")).toBe(false);
	});

	test("caret ranges stay within the compatible version line", () => {
		expect(matchesServiceRange("1.9.9", "^1.2.3")).toBe(true);
		expect(matchesServiceRange("1.2.2", "^1.2.3")).toBe(false);
		expect(matchesServiceRange("2.0.0", "^1.2.3")).toBe(false);
		expect(matchesServiceRange("0.2.9", "^0.2.3")).toBe(true);
		expect(matchesServiceRange("0.3.0", "^0.2.3")).toBe(false);
		expect(matchesServiceRange("0.0.4", "^0.0.3")).toBe(false);
		expect(matchesServiceRange("1.3.0-rc.1", "^1.2.3")).toBe(false);
		expect(matchesServiceRange("1.2.3-beta.2", "^1.2.3-beta.1")).toBe(true);
		expect(matchesServiceRange("1.2.4-beta.1", "^1.2.3-beta.1")).toBe(false);
	});

	test("an omitted range matches any valid version; an invalid provider version never matches", () => {
		expect(matchesServiceRange("3.4.5", undefined)).toBe(true);
		expect(matchesServiceRange("not-a-version", undefined)).toBe(false);
		expect(matchesServiceRange("not-a-version", "^1.0.0")).toBe(false);
	});

	test("non-string versions and ranges degrade instead of throwing a bare TypeError", () => {
		expect(parseServiceVersion(42 as never)).toBeUndefined();
		expect(isValidServiceVersion(42 as never)).toBe(false);
		expect(isValidServiceVersion(null as never)).toBe(false);
		expect(isValidServiceRange(null as never)).toBe(false);
		expect(isValidServiceRange(42 as never)).toBe(false);
		expect(matchesServiceRange(42 as never, undefined)).toBe(false);
		expect(matchesServiceRange(42 as never, "^1.0.0")).toBe(false);
		expect(compareServiceVersions(42 as never, "1.2.3")).toBe(0);
		expect(() => matchesServiceRange("1.2.3", 42 as never)).toThrow(expect.objectContaining({ code: "plugin.service_invalid_range" }));
	});

	test("precedence orders prereleases below their release", () => {
		expect(compareServiceVersions("1.0.0-alpha.2", "1.0.0-alpha.10")).toBe(-1);
		expect(compareServiceVersions("1.0.0-alpha", "1.0.0-beta")).toBe(-1);
		expect(compareServiceVersions("1.0.0-rc.1", "1.0.0")).toBe(-1);
		expect(compareServiceVersions("1.0.0+build.1", "1.0.0+build.2")).toBe(0);
	});

	test("numeric prerelease identifiers above 2^53 compare by magnitude, not floating point", () => {
		expect(compareServiceVersions("1.0.0-9999999999999999999", "1.0.0-9999999999999999998")).toBe(1);
		expect(compareServiceVersions("1.0.0-10000000000000000001", "1.0.0-10000000000000000002")).toBe(-1);
		expect(compareServiceVersions("1.0.0-9007199254740992", "1.0.0-9007199254740993")).toBe(-1);
		expect(compareServiceVersions("1.0.0-9007199254740993", "1.0.0-9007199254740993")).toBe(0);
	});

	test("invalid ranges fail with a stable code", () => {
		for (const range of ["~1.2.3", "^latest", "1.2", ">=1.0.0"]) {
			expect(() => matchesServiceRange("1.2.3", range)).toThrow(
				expect.objectContaining({ code: "plugin.service_invalid_range", params: { range } }),
			);
		}
		expect(new PluginServiceError("plugin.service_missing", "gone").code).toBe("plugin.service_missing");
	});
});

describe("service error serialization", () => {
	test("every service error code is the catalogued ERROR_CODES value, with its category", () => {
		const codes: readonly PluginServiceErrorCode[] = [
			ERROR_CODES.pluginServiceMissing,
			ERROR_CODES.pluginServiceIncompatible,
			ERROR_CODES.pluginServiceInvalidRange,
			ERROR_CODES.pluginServiceInvalidVersion,
			ERROR_CODES.pluginServiceInvalidId,
			ERROR_CODES.pluginServiceDuplicate,
			ERROR_CODES.pluginServiceContractInvalid,
		];

		expect(codes).toEqual([
			"plugin.service_missing",
			"plugin.service_incompatible",
			"plugin.service_invalid_range",
			"plugin.service_invalid_version",
			"plugin.service_invalid_id",
			"plugin.service_duplicate",
			"plugin.service_contract_invalid",
		]);
		for (const code of codes) {
			expect(Object.values(ERROR_CODES)).toContain(code);
			expect(new PluginServiceError(code, "probe").code).toBe(code);
		}
		expect(new PluginServiceError(ERROR_CODES.pluginServiceMissing, "gone").category).toBe("not_found");
		expect(new PluginServiceError(ERROR_CODES.pluginServiceDuplicate, "again").category).toBe("conflict");
		expect(new PluginServiceError(ERROR_CODES.pluginServiceIncompatible, "no match").category).toBe("validation");
		expect(new PluginServiceError(ERROR_CODES.pluginServiceContractInvalid, "bad contract").category).toBe("validation");
	});

	test("a service error serializes its message, code, category and params for structured loggers", () => {
		const error = new PluginServiceError("plugin.service_missing", "missing svc", { id: "svc" });
		const expected = {
			name: "PluginServiceError",
			message: "missing svc",
			code: "plugin.service_missing",
			category: "not_found",
			params: { id: "svc" },
		};

		expect(error.toJSON()).toEqual(expected);
		expect(JSON.stringify(error)).toBe(JSON.stringify(expected));
	});

	test("a service error copies its params so mutations and unserializable values cannot break toJSON", () => {
		const params: Record<string, string | number> = { id: "svc" };
		const error = new PluginServiceError("plugin.service_missing", "missing svc", params);
		const cyclic: Record<string, unknown> = {};
		cyclic.self = cyclic;
		(params as Record<string, unknown>).id = "changed";
		(params as Record<string, unknown>).loop = cyclic;

		expect(error.toJSON().params).toEqual({ id: "svc" });
		expect(() => JSON.stringify(error)).not.toThrow();

		const tricky = new PluginServiceError("plugin.service_missing", "missing svc", {
			id: 10n as unknown as number,
			loop: cyclic as unknown as number,
		});
		expect(() => JSON.stringify(tricky)).not.toThrow();
		expect(tricky.toJSON().params).toEqual({ id: "10" });
	});

	test("a params key named __proto__ survives the copy as an ordinary entry", () => {
		const params = JSON.parse('{"__proto__":"p","id":"7"}') as Record<string, string>;
		const error = new PluginServiceError("plugin.service_missing", "missing svc", params);
		const copied = error.toJSON().params as Record<string, string>;

		expect(Object.hasOwn(copied, "__proto__")).toBe(true);
		expect(Object.getOwnPropertyDescriptor(copied, "__proto__")?.value).toBe("p");
		expect(copied.id).toBe("7");
		expect(JSON.stringify(copied)).toBe('{"__proto__":"p","id":"7"}');
	});
});
