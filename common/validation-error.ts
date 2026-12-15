export interface ValidationFieldError {
	path: string;
	message: string;
	value: unknown;
}

/**
 * Raised before a request is sent or a link is built when its input cannot
 * form a valid request or link: a path segment that is empty, `undefined` or
 * `null`, a dot segment (`"."`/`".."`), or a quick connect code that is not
 * complete. Payload and domain validation stays on the server, whose answer
 * arrives as a `ReelVaultError` with the problem details.
 */
export class ReelVaultValidationError extends Error {
	public readonly errors: ValidationFieldError[];
	public readonly method: string | undefined;
	public readonly url: string | undefined;

	constructor(errors: ValidationFieldError[], options: { method?: string | undefined; url?: string | undefined } = {}) {
		const fields = copyValidationFields(errors);
		const summary = fields.map((e) => `${e.path || "(root)"}: ${e.message}`).join("; ");
		super(`Validation failed${summary ? `: ${summary}` : ""}`);
		this.name = "ReelVaultValidationError";
		this.errors = fields;
		this.method = readOptionString(options, "method");
		this.url = readOptionString(options, "url");
	}

	override toString(): string {
		const suffix = this.url ? ` (${this.method ?? "request"} ${this.url})` : "";

		return `${this.name}: ${this.message}${suffix}`;
	}

	toJSON(): Record<string, unknown> {
		const fields = copyValidationFields(this.errors);

		return {
			name: this.name,
			message: this.message,
			// Only the serialized form is sanitized: the instance keeps the
			// caller's original values for programmatic reads. Entries are read
			// defensively too, so a later mutation of the public field (a non-
			// array replacement, a non-object entry, a throwing getter) cannot
			// break logging.
			errors: fields.map((copied) => ({
				path: copied.path,
				message: copied.message,
				value: serializedValidationValue(copied.value),
			})),
			method: this.method,
			url: this.url,
		};
	}
}

/** One entry as a defensive own copy; malformed entries and throwing accessors degrade instead of throwing. */
function copyValidationField(entry: unknown): ValidationFieldError {
	if (typeof entry !== "object" || entry === null) {
		return { path: "", message: "Invalid validation error entry", value: entry };
	}

	let path = "";
	try {
		const candidate = (entry as { path?: unknown }).path;
		if (typeof candidate === "string") path = candidate;
	} catch {
		// An unreadable path degrades to the root marker.
	}

	let message = "Invalid validation error entry";
	try {
		const candidate = (entry as { message?: unknown }).message;
		if (typeof candidate === "string") message = candidate;
	} catch {
		// An unreadable message degrades to the placeholder.
	}

	let value: unknown;
	try {
		value = (entry as { value?: unknown }).value;
	} catch {
		value = undefined;
	}

	return { path, message, value };
}

function copyValidationFields(errors: readonly ValidationFieldError[]): ValidationFieldError[] {
	if (!Array.isArray(errors)) return [];

	let length: number;
	try {
		length = errors.length;
	} catch {
		return [];
	}

	const fields: ValidationFieldError[] = [];
	for (let index = 0; index < length; index += 1) {
		let entry: unknown;
		try {
			entry = errors[index];
		} catch {
			entry = undefined;
		}
		fields.push(copyValidationField(entry));
	}

	return fields;
}

/**
 * One captured validation `value` as JSON-safe log data, without descending
 * into the caller's object: JSON primitives pass through, a `bigint` reads as
 * its text, a date as its ISO text (an invalid date as its invalid marker),
 * and anything else — a cyclic or nested object, an array, a function — as a
 * short type tag, so `JSON.stringify` of the error can never throw on a value
 * the SDK itself captured.
 */
function serializedValidationValue(value: unknown): unknown {
	if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === undefined) {
		return value;
	}
	if (typeof value === "bigint") return value.toString();
	if (value instanceof Date) {
		try {
			return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
		} catch {
			return "object";
		}
	}
	if (Array.isArray(value)) return "array";

	return typeof value;
}

/** Reads one property from a foreign payload; a throwing accessor is treated as absent. */
function readField(owner: Record<string, unknown>, field: string): unknown {
	try {
		return owner[field];
	} catch {
		return undefined;
	}
}

/** Reads one property from a foreign options object; a non-object or throwing accessor is treated as absent. */
function readOption(options: unknown, field: string): unknown {
	return isRecord(options) ? readField(options, field) : undefined;
}

function readOptionString(options: unknown, field: string): string | undefined {
	const value = readOption(options, field);

	return typeof value === "string" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
