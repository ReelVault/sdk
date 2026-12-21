import { describe, expect, test } from "bun:test";

import { createPluginTestHost } from "../testing";
import type { IsAssignable } from "../tests/helpers/is-assignable";
import { checkProperty, custom } from "../tests/helpers/property.helper";
import { type ConfigDefinition, type ConfigField, defineConfig, field, type InferConfig, type PluginConfig } from "./config";
import { definePlugin } from "./host";

const typedConfig = defineConfig({
	greeting: field.string({ label: "Greeting", default: "Hello" }),
	retries: field.number({ label: "Retries", default: 3 }),
	enabled: field.boolean({ label: "Enabled" }),
	apiKey: field.secret({ label: "API key", required: true }),
	mode: field.select({
		label: "Mode",
		default: "a",
		options: [
			{ label: "A", value: "a" },
			{ label: "B", value: "b" },
		],
	}),
	level: field.select({
		label: "Level",
		options: [
			{ label: "Low", value: 1 },
			{ label: "High", value: 2 },
		],
	}),
});

type TypedConfig = InferConfig<typeof typedConfig>;
type TypedParsed = ReturnType<typeof typedConfig.parse>;

/** The same field shape declared as an interface instead of an object literal. */
interface TypedFields {
	readonly greeting: ConfigField<string>;
	readonly retries: ConfigField<number>;
	readonly enabled: ConfigField<boolean | undefined>;
	readonly apiKey: ConfigField<string | undefined>;
	readonly mode: ConfigField<"a" | "b">;
	readonly level: ConfigField<1 | 2 | undefined>;
}

const interfaceConfig = defineConfig<TypedFields>({
	greeting: field.string({ label: "Greeting", default: "Hello" }),
	retries: field.number({ label: "Retries", default: 3 }),
	enabled: field.boolean({ label: "Enabled" }),
	apiKey: field.secret({ label: "API key", required: true }),
	mode: field.select({
		label: "Mode",
		default: "a",
		options: [
			{ label: "A", value: "a" },
			{ label: "B", value: "b" },
		],
	}),
	level: field.select({
		label: "Level",
		options: [
			{ label: "Low", value: 1 },
			{ label: "High", value: 2 },
		],
	}),
});

type InterfaceParsed = ReturnType<typeof interfaceConfig.parse>;

let greetingSeen: string | undefined;
const typedPlugin = definePlugin(typedConfig, {
	setup(host) {
		greetingSeen = host.config.greeting;
	},
});

type PluginParsed = ReturnType<typeof typedPlugin.config.parse>;

/**
 * `parse` must return the exact inferred config — defaulted fields are not
 * `undefined`, fields without a default are — through both `defineConfig`
 * directly and the `config` carried by `definePlugin`. The broad
 * `PluginConfig` record stays compatible for arbitrary-record consumers.
 */
const _typedParseProbes: [
	IsAssignable<TypedParsed, TypedConfig>,
	IsAssignable<TypedConfig, TypedParsed>,
	IsAssignable<TypedParsed, PluginConfig>,
	IsAssignable<TypedParsed["greeting"], string>,
	IsAssignable<string, TypedParsed["greeting"]>,
	IsAssignable<TypedParsed["enabled"], boolean | undefined>,
	IsAssignable<boolean | undefined, TypedParsed["enabled"]>,
	IsAssignable<TypedParsed["apiKey"], string | undefined>,
	IsAssignable<TypedParsed["mode"], "a" | "b">,
	IsAssignable<"a" | "b", TypedParsed["mode"]>,
	IsAssignable<TypedParsed["level"], 1 | 2 | undefined>,
	IsAssignable<1 | 2 | undefined, TypedParsed["level"]>,
	IsAssignable<string | undefined, TypedParsed["greeting"]>,
	IsAssignable<InterfaceParsed, TypedConfig>,
	IsAssignable<TypedConfig, InterfaceParsed>,
	IsAssignable<InterfaceParsed, PluginConfig>,
	IsAssignable<typeof typedConfig, ConfigDefinition>,
	IsAssignable<ConfigDefinition, typeof typedConfig>,
	IsAssignable<PluginParsed, TypedConfig>,
	IsAssignable<TypedConfig, PluginParsed>,
	IsAssignable<string, PluginParsed["greeting"]>,
	IsAssignable<string | undefined, PluginParsed["greeting"]>,
] = [true, true, true, true, true, true, true, true, true, true, true, true, false, true, true, true, true, false, true, true, true, false];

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

	test("lenient parsing falls back to defaults at load time while strict parsing still refuses at save time", () => {
		const loadable = defineConfig({
			token: field.string({ label: "Token", required: true, minLength: 8 }),
			webhookUrl: field.string({ label: "Webhook", pattern: HTTPS_URL, default: "https://fallback.example" }),
			retries: field.number({ label: "Retries", min: 1, max: 5, default: 3 }),
			quota: field.number({ label: "Quota", required: true, min: 10 }),
		});
		const stored = { token: "short", webhookUrl: "http://plain", retries: 99 };

		expect(() => loadable.parse(stored)).toThrow("shorter than 8 characters");
		expect(loadable.parse(stored, { lenient: true })).toEqual({
			token: undefined,
			webhookUrl: "https://fallback.example",
			retries: 3,
			quota: undefined,
		});
		// A conforming stored value is kept as-is in both modes.
		const conforming = { token: "long-enough", webhookUrl: "https://hook.example", retries: 2, quota: 12 };
		expect(loadable.parse(conforming, { lenient: true })).toEqual(conforming);
		expect(loadable.parse(conforming)).toEqual(conforming);
	});

	test("lenient parsing treats an empty required string as unset, strict keeps the defaulted-empty quirk", () => {
		const withDefault = defineConfig({ token: field.string({ label: "Token", required: true, default: "fallback" }) });

		expect(withDefault.parse({ token: "" }, { lenient: true })).toEqual({ token: "fallback" });
		expect(withDefault.parse({ token: "" })).toEqual({ token: "" });
		expect(() => withDefault.parse(["not-an-object"], { lenient: true })).toThrow("must be an object");
	});

	test("number fields accept only numbers and numeric strings and fall back to the default for other types", () => {
		const config = defineConfig({
			retries: field.number({ label: "Retries", default: 3 }),
			required: field.number({ label: "Required" }),
		});

		expect(config.parse({ retries: 5, required: 1 })).toEqual({ retries: 5, required: 1 });
		expect(config.parse({ retries: "5", required: "2.5" })).toEqual({ retries: 5, required: 2.5 });
		expect(config.parse({ retries: " 7 ", required: "-1" })).toEqual({ retries: 7, required: -1 });
		for (const raw of [
			true,
			false,
			[5],
			{},
			[],
			null,
			undefined,
			Number.NaN,
			Number.POSITIVE_INFINITY,
			"abc",
			"Infinity",
			"0x10",
			" ",
			"1,5",
		]) {
			expect(config.parse({ retries: raw, required: 1 })).toEqual({ retries: 3, required: 1 });
		}
		// A wrong-type value on a required field with no default falls back to that default too.
		expect(config.parse({ retries: 5, required: true })).toEqual({ retries: 5, required: undefined });
	});

	test("numeric strings still go through number bounds and string patterns in strict and lenient modes", () => {
		const config = defineConfig({
			retries: field.number({ label: "Retries", min: 1, max: 5, default: 3 }),
			code: field.string({ label: "Code", pattern: LOWERCASE_WORD, default: "ok" }),
		});

		expect(config.parse({ retries: "2", code: "abc" })).toEqual({ retries: 2, code: "abc" });
		expect(() => config.parse({ retries: "2", code: "ABC" })).toThrow("does not match the expected format");
		expect(config.parse({ retries: "2", code: "ABC" }, { lenient: true })).toEqual({ retries: 2, code: "ok" });
		expect(() => config.parse({ retries: "6", code: "abc" })).toThrow("at most 5");
		expect(() => config.parse({ retries: "0", code: "abc" })).toThrow("at least 1");
		expect(config.parse({ retries: "6", code: "abc" }, { lenient: true })).toEqual({ retries: 3, code: "abc" });
		expect(config.parse({ retries: "0", code: "abc" }, { lenient: true })).toEqual({ retries: 3, code: "abc" });
		expect(config.parse({ retries: true, code: "abc" })).toEqual({ retries: 3, code: "abc" });
	});

	test("parse returns the exact inferred fields, applying defaults and keeping validation", () => {
		expect(typedConfig.parse({}, { lenient: true })).toEqual({
			greeting: "Hello",
			retries: 3,
			enabled: undefined,
			apiKey: undefined,
			mode: "a",
			level: undefined,
		});
		expect(typedConfig.parse({ greeting: "Hi", retries: 5, enabled: true, apiKey: "secret", mode: "b", level: 2 })).toEqual({
			greeting: "Hi",
			retries: 5,
			enabled: true,
			apiKey: "secret",
			mode: "b",
			level: 2,
		});
		expect(() => typedConfig.parse({})).toThrow("is required");
		expect(interfaceConfig.parse({}, { lenient: true })).toEqual(typedConfig.parse({}, { lenient: true }));
	});

	test("a plugin's parsed config feeds the test host without a cast", async () => {
		const host = createPluginTestHost<TypedConfig>({ config: typedPlugin.config.parse({}, { lenient: true }) });
		const greeting: string = host.config.greeting;

		await typedPlugin.setup(host);

		expect(greeting).toBe("Hello");
		expect(greetingSeen).toBe("Hello");
		expect(host.config).toEqual({ greeting: "Hello", retries: 3, enabled: undefined, apiKey: undefined, mode: "a", level: undefined });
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
