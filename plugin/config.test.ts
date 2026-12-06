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
