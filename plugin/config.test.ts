import { describe, expect, test } from "bun:test";
import { checkProperty, custom } from "../tests/helpers/property.helper";
import { defineConfig, field } from "./config";

const HTTPS_URL = /^https:\/\//;
const LOWERCASE_WORD = /^[a-z]+$/;

describe("plugin configuration parsing", () => {
	const config = defineConfig({
		webhookUrl: field.string({ label: "Webhook", pattern: HTTPS_URL, minLength: 12 }),
		token: field.string({ label: "Token", required: true, minLength: 8 }),
	});

	test("an optional field the admin left empty parses as unset instead of failing its format", () => {
		expect(config.parse({ webhookUrl: "", token: "abcdefgh" })).toEqual({ webhookUrl: undefined, token: "abcdefgh" });
	});

	test("a filled optional field still has to match its format", () => {
		expect(() => config.parse({ webhookUrl: "http://plain", token: "abcdefgh" })).toThrow("does not match the expected format");
	});

	test("a required field left empty is still refused", () => {
		expect(() => config.parse({ webhookUrl: "", token: "" })).toThrow("shorter than 8 characters");
	});

	test("descriptors carry the length and pattern constraints as plain data", () => {
		expect(config.descriptors).toEqual([
			{ name: "webhookUrl", type: "string", label: "Webhook", minLength: 12, pattern: { source: "^https:\\/\\/", flags: "" } },
			{ name: "token", type: "string", label: "Token", required: true, minLength: 8 },
		]);
	});

	test("a required field without a default refuses a missing or empty value", () => {
		const required = defineConfig({ token: field.string({ label: "Token", required: true }) });

		expect(() => required.parse({})).toThrow("is required");
		expect(() => required.parse({ token: null })).toThrow("is required");
		expect(() => required.parse({ token: "" })).toThrow("is required");
		expect(required.parse({ token: "abc" })).toEqual({ token: "abc" });
	});

	test("a required field with a default keeps falling back to it when missing", () => {
		const withDefault = defineConfig({ token: field.string({ label: "Token", required: true, default: "fallback" }) });

		expect(withDefault.parse({})).toEqual({ token: "fallback" });
		expect(withDefault.parse({ token: "" })).toEqual({ token: "" });
	});

	test("a required number without a default refuses a missing or empty value", () => {
		const required = defineConfig({ retries: field.number({ label: "Retries", required: true }) });

		expect(() => required.parse({})).toThrow("is required");
		expect(() => required.parse({ retries: "" })).toThrow("is required");
		expect(required.parse({ retries: 3 })).toEqual({ retries: 3 });
	});

	test("a global pattern parses the same value the same way on every call", () => {
		const global = defineConfig({ code: field.string({ label: "Code", pattern: /^a+$/g }) });

		expect(global.parse({ code: "aa" })).toEqual({ code: "aa" });
		expect(global.parse({ code: "aa" })).toEqual({ code: "aa" });
		expect(global.parse({ code: "aa" })).toEqual({ code: "aa" });
		expect(() => global.parse({ code: "ab" })).toThrow("does not match the expected format");
		expect(global.parse({ code: "aa" })).toEqual({ code: "aa" });
	});
});

test("an empty optional string is the default whatever its constraints, while a non-empty one is kept or refused", () => {
	checkProperty(
		custom((random) => ({
			required: random() < 0.5,
			minLength: random() < 0.5 ? 1 + Math.floor(random() * 8) : undefined,
			maxLength: random() < 0.5 ? 5 + Math.floor(random() * 20) : undefined,
			pattern: random() < 0.5 ? LOWERCASE_WORD : undefined,
			defaultValue: `default-${Math.floor(random() * 10)}`,
			raw: Array.from({ length: 1 + Math.floor(random() * 7) }, () => "abz019-"[Math.floor(random() * 6)] ?? "a").join(""),
		})),
		({ required, minLength, maxLength, pattern, defaultValue, raw }) => {
			const config = defineConfig({
				value: field.string({ label: "Value", required, minLength, maxLength, pattern, default: defaultValue }),
			});
			type Outcome = { ok: unknown } | { failed: true };
			const attempt = (input: string): Outcome => {
				try {
					return { ok: config.parse({ value: input }).value };
				} catch {
					return { failed: true };
				}
			};

			const emptyInvalid = (minLength ?? 0) > 0 || (pattern !== undefined && !pattern.test(""));
			let expectedEmpty: Outcome = { ok: defaultValue };
			if (required) expectedEmpty = emptyInvalid ? { failed: true } : { ok: "" };
			expect(attempt("")).toEqual(expectedEmpty);

			const nonEmpty = attempt(raw);
			expect("ok" in nonEmpty ? nonEmpty.ok : raw).toBe(raw);
		},
		{ runs: 300, seed: 0x434f4e46 },
	);
});
