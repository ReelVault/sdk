import { isRecord } from "../common/type.utils";
import type { PluginLocalizedText } from "./vocabulary";

/**
 * Declarative plugin configuration.
 *
 * ```ts
 * import { definePlugin, defineConfig, field } from "@reelvault/sdk/plugin";
 *
 * export default definePlugin(
 *   defineConfig({
 *     apiKey: field.secret({ label: "API key", required: true, default: "" }),
 *     language: field.string({ label: "Language", default: "en-US" }),
 *   }),
 *   { async setup(host) { host.config.language; } },
 * );
 * ```
 *
 * `defineConfig` derives the admin form descriptors and the runtime parser from
 * the field specs, so authors never hand-write `parse()`/defaults/type guards.
 * A field with a `default` is always present after parsing (and typed as such);
 * a field without one parses to `undefined` when the admin left it empty.
 */
export type PluginConfig = Readonly<Record<string, unknown>>;

export type PluginConfigFieldType = "string" | "number" | "boolean" | "select" | "secret";

export interface PluginConfigFieldOption {
	label: PluginLocalizedText;
	value: string | number;
}

/** A field pattern as plain data: a `RegExp` itself cannot cross to the admin form. */
export interface PluginConfigFieldPattern {
	source: string;
	flags: string;
}

/** Serialisable descriptor consumed by the admin configuration form. */
export interface PluginConfigField {
	name: string;
	type: PluginConfigFieldType;
	label: PluginLocalizedText;
	description?: PluginLocalizedText;
	default?: unknown;
	required?: boolean;
	min?: number;
	max?: number;
	step?: number;
	minLength?: number;
	maxLength?: number;
	pattern?: PluginConfigFieldPattern;
	options?: PluginConfigFieldOption[];
}

interface StringFieldSpec {
	label: PluginLocalizedText;
	description?: PluginLocalizedText | undefined;
	required?: boolean | undefined;
	default?: string | undefined;
	pattern?: RegExp | undefined;
	minLength?: number | undefined;
	maxLength?: number | undefined;
}

interface NumberFieldSpec {
	label: PluginLocalizedText;
	description?: PluginLocalizedText | undefined;
	required?: boolean | undefined;
	default?: number | undefined;
	min?: number | undefined;
	max?: number | undefined;
	step?: number | undefined;
}

interface BooleanFieldSpec {
	label: PluginLocalizedText;
	description?: PluginLocalizedText | undefined;
	required?: boolean | undefined;
	default?: boolean | undefined;
}

interface SelectFieldSpec {
	label: PluginLocalizedText;
	description?: PluginLocalizedText | undefined;
	required?: boolean | undefined;
	default?: string | number | undefined;
	options: readonly PluginConfigFieldOption[];
}

/**
 * A field descriptor plus a compile-time marker for its parsed value type.
 * With `const` type parameters, `hasDefault` is reflected into the value type so
 * `host.config` is exact: `field.string({ default: "x" })` → `string`,
 * `field.string({ label: "x" })` → `string | undefined`.
 */
export interface ConfigField<TValue = unknown> {
	readonly type: PluginConfigFieldType;
	readonly label: PluginLocalizedText;
	readonly description?: PluginLocalizedText | undefined;
	readonly required?: boolean | undefined;
	readonly default?: unknown;
	readonly pattern?: RegExp | undefined;
	readonly minLength?: number | undefined;
	readonly maxLength?: number | undefined;
	readonly min?: number | undefined;
	readonly max?: number | undefined;
	readonly step?: number | undefined;
	readonly options?: readonly PluginConfigFieldOption[] | undefined;
	/** Compile-time only marker — never assigned at runtime. */
	readonly __value?: TValue;
}

type WithDefault<TSpec, TValue> = TSpec extends { default: TValue } ? TValue : TValue | undefined;

type OptionsValue<TOptions> = TOptions extends ReadonlyArray<{ value: infer TValue }> ? TValue : string | number;

export const field = {
	string<const TSpec extends StringFieldSpec>(spec: TSpec): ConfigField<WithDefault<TSpec, string>> {
		return { type: "string", ...spec };
	},
	secret<const TSpec extends StringFieldSpec>(spec: TSpec): ConfigField<WithDefault<TSpec, string>> {
		return { type: "secret", ...spec };
	},
	number<const TSpec extends NumberFieldSpec>(spec: TSpec): ConfigField<WithDefault<TSpec, number>> {
		return { type: "number", ...spec };
	},
	boolean<const TSpec extends BooleanFieldSpec>(spec: TSpec): ConfigField<WithDefault<TSpec, boolean>> {
		return { type: "boolean", ...spec };
	},
	select<const TSpec extends SelectFieldSpec>(
		spec: TSpec,
	): ConfigField<
		TSpec extends { default: OptionsValue<TSpec["options"]> } ? OptionsValue<TSpec["options"]> : OptionsValue<TSpec["options"]> | undefined
	> {
		return { type: "select", ...spec };
	},
} as const;

export type PluginConfigShape = Record<string, ConfigField>;

/**
 * Every field of `TFields` is a `ConfigField`. Stated as a mapped constraint
 * (not `Record<string, ConfigField>`) so a field shape declared with an
 * `interface` — which carries no implicit index signature — is accepted too.
 */
type ConfigFieldsShape<TFields> = { readonly [K in keyof TFields]: ConfigField };

export type InferFields<TFields extends ConfigFieldsShape<TFields>> = {
	readonly [K in keyof TFields]: TFields[K] extends ConfigField<infer TValue> ? TValue : never;
};

/**
 * Resolves the parsed value type of a config definition — accepts either the
 * `ConfigDefinition` returned by `defineConfig` or a bare field shape.
 */
export type InferConfig<T> =
	T extends ConfigDefinition<infer TFields> ? InferFields<TFields> : T extends ConfigFieldsShape<T> ? InferFields<T> : never;

export interface PluginConfigParseOptions {
	/**
	 * Load-time leniency. The default (`false`) is the strict save-time
	 * contract: a length, range or pattern violation — or a missing/empty
	 * `required` field with no `default` — throws, so the admin cannot save
	 * (or enable through a save) a form that leaves the plugin misconfigured.
	 * With `true`, every non-conforming value falls back to the field's
	 * `default` (`undefined` when none is declared) instead of throwing, so a
	 * plugin whose key was never entered still loads and runs on defaults
	 * until the admin fills the form in. Use strict when persisting a form,
	 * lenient when loading stored values at plugin start. A configuration
	 * that is not an object still throws in both modes.
	 */
	lenient?: boolean | undefined;
}

export interface ConfigDefinition<TFields extends ConfigFieldsShape<TFields> = PluginConfigShape> {
	/** The raw field specs (only the SDK and server read this). */
	readonly fields: TFields;
	/** Serialisable descriptors for the admin configuration form. */
	readonly descriptors: readonly PluginConfigField[];
	/**
	 * Normalises stored values, applying defaults and per-type validation, and
	 * returns them typed as the inferred config (`InferConfig` of this definition).
	 * A `required` field with no `default` refuses a missing value and (for
	 * strings and numbers) an empty one; a field with a `default` keeps the
	 * historical behaviour of falling back to it. A stored value of the wrong
	 * type falls back silently to the field's `default` — by design, so a
	 * damaged stored configuration cannot keep a plugin from being enabled;
	 * length, range and pattern violations on a correctly typed value throw.
	 * Pass `{ lenient: true }` at load time to fall back to the default for
	 * those violations too (see `PluginConfigParseOptions`).
	 */
	parse(value: unknown, options?: PluginConfigParseOptions): InferFields<TFields>;
}

export function defineConfig<TFields extends ConfigFieldsShape<TFields>>(fields: TFields): ConfigDefinition<TFields> {
	const descriptors = Object.entries<ConfigField>(fields).map(([name, configField]) => toDescriptor(name, configField));

	return {
		fields,
		descriptors,
		parse: (value, options) => parseConfig(fields, value, options?.lenient === true),
	};
}

export function isConfigDefinition(value: unknown): value is ConfigDefinition {
	return isRecord(value) && typeof value.parse === "function" && Array.isArray(value.descriptors);
}

function toDescriptor(name: string, configField: ConfigField): PluginConfigField {
	return {
		name,
		type: configField.type,
		label: configField.label,
		...(configField.description !== undefined ? { description: configField.description } : {}),
		...(configField.default !== undefined ? { default: configField.default } : {}),
		...(configField.required !== undefined ? { required: configField.required } : {}),
		...(configField.min !== undefined ? { min: configField.min } : {}),
		...(configField.max !== undefined ? { max: configField.max } : {}),
		...(configField.step !== undefined ? { step: configField.step } : {}),
		...(configField.minLength !== undefined ? { minLength: configField.minLength } : {}),
		...(configField.maxLength !== undefined ? { maxLength: configField.maxLength } : {}),
		...(configField.pattern !== undefined ? { pattern: { source: configField.pattern.source, flags: configField.pattern.flags } } : {}),
		...(configField.options !== undefined ? { options: [...configField.options] } : {}),
	};
}

function parseConfig<TFields extends ConfigFieldsShape<TFields>>(fields: TFields, value: unknown, lenient: boolean): InferFields<TFields> {
	if (!isRecord(value)) throw new Error("Plugin configuration must be an object");

	const parsed: Record<string, unknown> = {};
	for (const [name, configField] of Object.entries<ConfigField>(fields)) {
		parsed[name] = parseField(name, configField, value[name], lenient);
	}

	if (!isParsedConfig(fields, parsed)) throw new Error("Plugin configuration could not be parsed");

	return parsed;
}

/**
 * Narrowing guard for the record `parseConfig` just built. `parseField` has
 * already validated every value (throwing where the strict contract requires
 * it); this verifies the dynamic-key loop populated exactly the declared
 * fields, which is what makes the record the inferred config shape.
 */
function isParsedConfig<TFields extends ConfigFieldsShape<TFields>>(
	fields: TFields,
	parsed: Record<string, unknown>,
): parsed is InferFields<TFields> {
	const entries = Object.entries<ConfigField>(fields);
	if (Object.keys(parsed).length !== entries.length) return false;

	return entries.every(([name]) => Object.hasOwn(parsed, name));
}

function parseField(name: string, configField: ConfigField, raw: unknown, lenient: boolean): unknown {
	// A required field without a default has no value to fall back to, so a missing stored value is an error, not `undefined` —
	// except at load time, where the plugin must still start (unset) until the admin enters it.
	if ((raw === undefined || raw === null) && configField.required && configField.default === undefined) {
		if (!lenient) throw new Error(`Plugin configuration '${name}' is required`);

		return configField.default;
	}

	switch (configField.type) {
		case "string":
		case "secret":
			return parseStringField(name, configField, raw, lenient);
		case "number":
			return parseNumberField(name, configField, raw, lenient);
		case "boolean":
			return typeof raw === "boolean" ? raw : configField.default;
		case "select": {
			if (raw === undefined || raw === null) return configField.default;

			const allowed = (configField.options ?? []).map((option) => option.value);

			return allowed.some((option) => option === raw) ? raw : configField.default;
		}
		default:
			return configField.default;
	}
}

function parseStringField(name: string, configField: ConfigField, raw: unknown, lenient: boolean): unknown {
	if (raw === undefined || raw === null) return configField.default;

	if (typeof raw !== "string") return configField.default;

	// An optional field the admin left empty is unset, not a too-short or malformed value.
	if (raw === "" && !configField.required) return configField.default;

	// At load time an empty required value is unset too: fall back to the default (or `undefined`) instead of refusing the plugin.
	if (lenient && raw === "" && configField.required) return configField.default;

	if (configField.minLength !== undefined && raw.length < configField.minLength) {
		if (!lenient) throw new Error(`Plugin configuration '${name}' is shorter than ${configField.minLength} characters`);

		return configField.default;
	}

	if (configField.maxLength !== undefined && raw.length > configField.maxLength) {
		if (!lenient) throw new Error(`Plugin configuration '${name}' is longer than ${configField.maxLength} characters`);

		return configField.default;
	}

	if (configField.pattern) {
		// A pattern carrying `g`/`y` remembers its last match in `lastIndex`; reset it so repeated parses agree.
		configField.pattern.lastIndex = 0;
		if (!configField.pattern.test(raw)) {
			if (!lenient) throw new Error(`Plugin configuration '${name}' does not match the expected format`);

			return configField.default;
		}
	}

	// Length and pattern rules above got their say first; an empty required value with no default to fall back to is still refused.
	if (raw === "" && configField.required && configField.default === undefined) {
		if (!lenient) throw new Error(`Plugin configuration '${name}' is required`);

		return configField.default;
	}

	return raw;
}

const NUMERIC_STRING_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * Number fields accept actual numbers and decimal numeric strings (the admin
 * form submits string values). Booleans, arrays, objects, null and other
 * non-numeric inputs are wrong types and fall back to the field's default.
 */
function coerceNumberFieldValue(raw: unknown): number | undefined {
	if (typeof raw === "number") return raw;
	if (typeof raw !== "string") return undefined;

	const trimmed = raw.trim();
	if (!NUMERIC_STRING_PATTERN.test(trimmed)) return undefined;

	return Number(trimmed);
}

function parseNumberField(name: string, configField: ConfigField, raw: unknown, lenient: boolean): unknown {
	if (raw === "") {
		if (configField.required && configField.default === undefined && !lenient)
			throw new Error(`Plugin configuration '${name}' is required`);

		return configField.default;
	}

	if (raw === undefined || raw === null) return configField.default;

	const value = coerceNumberFieldValue(raw);
	if (value === undefined || !Number.isFinite(value)) return configField.default;

	if (configField.min !== undefined && value < configField.min) {
		if (!lenient) throw new Error(`Plugin configuration '${name}' must be at least ${configField.min}`);

		return configField.default;
	}

	if (configField.max !== undefined && value > configField.max) {
		if (!lenient) throw new Error(`Plugin configuration '${name}' must be at most ${configField.max}`);

		return configField.default;
	}

	return value;
}
