/**
 * Structured error hierarchy for the ReelVault SDK client.
 *
 * Every error produced by the client carries enough context to be logged or
 * rendered without additional lookups: status, machine-readable code, request
 * id, URL, method and the raw response payload. `toJSON()` makes them safe to
 * pipe into structured loggers (pino, etc.).
 */

import type { ApiProblemError } from "@sdk/common/api";
import { type ErrorCode, isErrorCode } from "@sdk/common/errors";

interface ReelVaultErrorOptions {
	method?: string | undefined;
	attempt?: number | undefined;
}

/**
 * True for HTTP statuses that are worth retrying: request timeouts, rate
 * limits and transient server errors.
 */
export function isRetryableStatus(status: number): boolean {
	return status === 408 || status === 425 || status === 429 || status >= 500;
}

export class ReelVaultError extends Error {
	public readonly status: number;
	public readonly statusText: string;
	/**
	 * The raw payload, kept by reference exactly as received or handed to the
	 * constructor. `toJSON()` emits that same value by identity when JSON can
	 * write it (no copy or materialization), and a short type tag otherwise.
	 */
	public readonly data: unknown;
	public readonly url: string;
	public readonly requestId?: string | undefined;
	/**
	 * The catalogued {@link ErrorCode} of the error envelope, when the server
	 * sent one this SDK catalogues. An uncatalogued server code stays
	 * available only in the raw `data` payload (see `common/errors`).
	 */
	public readonly code?: ErrorCode | undefined;
	/** Interpolation values for the frontend translation of `code`. */
	public readonly params?: Record<string, string | number | boolean | null> | undefined;
	/**
	 * The RFC 9457 `errors` members of the error envelope (field-level
	 * validation problems), defensively parsed from `data`: only records whose
	 * `pointer`/`parameter`/`code`/`detail` fields are strings when present
	 * survive, carrying just those fields, with `code` kept only when it is a
	 * catalogued {@link ErrorCode}. Absent or unusable → `undefined`,
	 * like `params`; the raw payload stays available unchanged in `data`.
	 */
	public readonly errors?: readonly ApiProblemError[] | undefined;
	public readonly method?: string | undefined;
	public readonly attempt?: number | undefined;

	constructor(
		status: number,
		statusText: string,
		data: unknown,
		url: string,
		requestId?: string,
		options: ReelVaultErrorOptions = {},
		cause?: Error,
	) {
		const method = readOptionString(options, "method");
		const attempt = readOptionNumber(options, "attempt");
		const context = method ? ` (${method} ${url})` : "";
		super(`HTTP ${status}: ${getErrorMessage(statusText, data, status)}${context}`, cause === undefined ? undefined : { cause });
		this.name = "ReelVaultError";

		this.status = status;
		this.statusText = statusText;
		this.data = data;
		this.url = url;
		this.requestId = requestId;
		this.code = getErrorCode(data);
		this.params = getErrorParams(data);
		this.errors = getErrorErrors(data);
		this.method = method;
		this.attempt = attempt;
	}

	/**
	 * Whether this error is safe to retry (rate limits and transient 5xx).
	 */
	get retryable(): boolean {
		return isRetryableStatus(this.status);
	}

	override toString(): string {
		const suffix = this.requestId ? ` [request-id: ${this.requestId}]` : "";

		return `${this.name}: ${this.message}${suffix}`;
	}

	/**
	 * Plain-logger view of the error. `data` is returned by identity — the
	 * caller's own payload, never a copy — because materializing every error's
	 * payload would cost on every failure; only values JSON cannot write
	 * (cycles, BigInt, non-objects) degrade to a short type tag, so the result
	 * stays JSON-safe.
	 */
	toJSON(): Record<string, unknown> {
		return {
			name: this.name,
			message: this.message,
			status: this.status,
			statusText: this.statusText,
			code: this.code,
			params: this.params,
			errors: this.errors,
			requestId: this.requestId,
			url: this.url,
			method: this.method,
			attempt: this.attempt,
			// Only the serialized form is sanitized: the instance keeps the
			// caller's original payload for programmatic reads.
			data: serializedErrorData(this.data),
			...causeField(this),
		};
	}
}

export class NetworkError extends Error {
	public readonly url: string;
	public readonly method?: string | undefined;
	public readonly attempt?: number | undefined;

	constructor(message: string, url: string, cause?: Error, method?: string, attempt?: number) {
		super(message, cause !== undefined ? { cause } : undefined);
		this.name = "NetworkError";
		this.url = url;
		this.method = method;
		this.attempt = attempt;
	}

	override toString(): string {
		return `${this.name}: ${this.message} (${this.url})`;
	}

	toJSON(): Record<string, unknown> {
		return {
			name: this.name,
			message: this.message,
			url: this.url,
			method: this.method,
			attempt: this.attempt,
			...causeField(this),
		};
	}
}

export interface ValidationFieldError {
	path: string;
	message: string;
	value: unknown;
}

/**
 * Raised by the client before a request is sent when its input cannot form a
 * valid request or link: a path segment that is empty, `undefined` or `null`,
 * a dot segment (`"."`/`".."`), or a quick connect code that is not complete. Payload and domain validation
 * stays on the server, whose answer arrives as a {@link ReelVaultError} with
 * the problem details.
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
 * Raised when a conditional request answers `304 Not Modified`. This is a
 * typed outcome, not a failure envelope: the SDK keeps no response cache, so
 * the caller keeps its own cached copy and reuses it. The error carries the
 * response `etag` (also in `params`), has name `NotModifiedError` and code
 * `not_modified`, and status `304`.
 */
export class NotModifiedError extends ReelVaultError {
	public readonly etag: string | undefined;

	constructor(etag: string | undefined, url: string, options: { method?: string | undefined; attempt?: number | undefined } = {}) {
		super(
			304,
			"Not Modified",
			etag === undefined ? { code: "not_modified" } : { code: "not_modified", params: { etag } },
			url,
			undefined,
			options,
		);
		this.name = "NotModifiedError";
		this.etag = etag;
	}

	override toJSON(): Record<string, unknown> {
		return { ...super.toJSON(), etag: this.etag };
	}
}

export class TimeoutError extends Error {
	public readonly url: string;
	public readonly timeout: number;
	public readonly method?: string | undefined;
	public readonly attempt?: number | undefined;

	constructor(url: string, timeout: number, cause?: Error, options: { method?: string | undefined; attempt?: number | undefined } = {}) {
		super(`Request timeout after ${timeout}ms`, cause === undefined ? undefined : { cause });
		this.name = "TimeoutError";
		this.url = url;
		this.timeout = timeout;
		this.method = readOptionString(options, "method");
		this.attempt = readOptionNumber(options, "attempt");
	}

	override toString(): string {
		return `${this.name}: ${this.message} (${this.url})`;
	}

	toJSON(): Record<string, unknown> {
		return {
			name: this.name,
			message: this.message,
			url: this.url,
			timeout: this.timeout,
			method: this.method,
			attempt: this.attempt,
			...causeField(this),
		};
	}
}

interface SerializableError extends Error {
	toJSON(): Record<string, unknown>;
}

function hasToJSON(error: Error): error is SerializableError {
	return "toJSON" in error && typeof error.toJSON === "function";
}

/**
 * The `cause` member for `toJSON()`: an error cause serializes through its own
 * `toJSON()` when it has one (an SDK error keeps its code and context), any
 * other error as `{ name, message }`. No cause — or a non-error cause a caller
 * attached by hand — leaves the field out entirely.
 *
 * A cause chain that loops back to the error being serialized (a caller
 * attaching an error as its own cause, or two errors causing each other)
 * would recurse through nested `toJSON()` calls until the stack overflows;
 * that link degrades to `{ name, message }` instead, so logging an error can
 * never throw for its cause graph. Walking the chain first is enough: the
 * owner appears in it before any node repeats, so a single cycle-safe pass
 * per link bounds the whole serialization.
 *
 * A foreign cause (a fetcher's own error, wrapped as `cause` by the
 * transport) may carry a `toJSON()` that throws or hands back a graph JSON
 * cannot write; that also degrades to the same leaf, so no caller code runs
 * unguarded inside an error's serialization. The cause itself is read inside
 * the guard too: a subclass getter that throws must not break the complete
 * error's `toJSON()` — it simply has no serializable cause.
 */
function causeField(owner: Error): { cause: Record<string, unknown> } | Record<string, never> {
	let cause: unknown;
	try {
		cause = owner.cause;
	} catch {
		return {};
	}
	if (!(cause instanceof Error)) return {};

	try {
		for (let current: unknown = cause, seen = new Set<Error>(); current instanceof Error && !seen.has(current); current = current.cause) {
			if (current === owner) return { cause: safeErrorLeaf(cause) };
			seen.add(current);
		}
	} catch {
		return { cause: safeErrorLeaf(cause) };
	}

	return { cause: serializedCause(cause) };
}

/** One error as just its name and message, read defensively so even a foreign accessor cannot throw. */
function errorLeaf(error: Error): { name: string; message: string } {
	try {
		return { name: error.name, message: error.message };
	} catch {
		return { name: "Error", message: "" };
	}
}

/** {@link errorLeaf} probed for JSON-writability, so a leaf carrying a mutated non-string name/message still cannot break a logger. */
function safeErrorLeaf(error: Error): { name: string; message: string } {
	const leaf = errorLeaf(error);
	try {
		JSON.stringify(leaf);

		return leaf;
	} catch {
		return { name: "Error", message: "" };
	}
}

/**
 * One cause through its own `toJSON()` when it has one, guarded: a throwing
 * `toJSON()` (or one returning a non-object, or a graph `JSON.stringify`
 * cannot write) degrades to {@link safeErrorLeaf} instead of breaking the
 * serialization of the error that carries the cause. The result is
 * materialized into a plain JSON value inside the guard, so a stateful
 * foreign `toJSON()` nested in the returned record cannot run again and throw
 * when a logger stringifies the already-serialized error.
 */
function serializedCause(cause: Error): Record<string, unknown> {
	try {
		const serialized: unknown = hasToJSON(cause) ? cause.toJSON() : safeErrorLeaf(cause);
		if (!isRecord(serialized)) return safeErrorLeaf(cause);
		const json = JSON.stringify(serialized);
		const materialized: unknown = JSON.parse(json);

		return isRecord(materialized) ? materialized : safeErrorLeaf(cause);
	} catch {
		return safeErrorLeaf(cause);
	}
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

/**
 * One error `data` payload as JSON-safe log data: a payload `JSON.stringify`
 * can write is emitted by identity, unchanged and never copied (the payloads
 * the SDK itself produces come from `JSON.parse`, so they pass through
 * whole), and anything else — a cyclic structure, a nested `bigint`, a
 * function a caller handed the public constructor — degrades to the same
 * short tag as a captured validation value, so `JSON.stringify` of the error
 * can never throw on its `data`.
 */
function serializedErrorData(data: unknown): unknown {
	if (data === null || typeof data === "string" || typeof data === "number" || typeof data === "boolean" || data === undefined) {
		return data;
	}
	if (typeof data === "bigint") return data.toString();
	if (typeof data !== "object") return typeof data;

	try {
		JSON.stringify(data);

		return data;
	} catch {
		return Array.isArray(data) ? "array" : "object";
	}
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

function readOptionNumber(options: unknown, field: string): number | undefined {
	const value = readOption(options, field);

	return typeof value === "number" ? value : undefined;
}

function getErrorMessage(statusText: string, data: unknown, status: number): string {
	if (isRecord(data)) {
		const detail = readField(data, "detail");
		const title = readField(data, "title");
		const message = detail ?? title;
		if (typeof message === "string" && message.length > 0) return message;

		const rawErrors = readField(data, "errors");
		if (Array.isArray(rawErrors)) {
			let hasErrors = false;
			try {
				hasErrors = rawErrors.length > 0;
			} catch {
				hasErrors = false;
			}
			if (hasErrors) {
				let first: unknown;
				try {
					first = rawErrors[0];
				} catch {
					first = undefined;
				}
				if (isRecord(first)) {
					const firstDetail = readField(first, "detail");
					if (typeof firstDetail === "string" && firstDetail.length > 0) return firstDetail;
				}

				if (typeof first === "string") return first;
			}
		}
	}

	return statusText || `Request failed with status ${status}`;
}

function getErrorCode(data: unknown): ErrorCode | undefined {
	if (!isRecord(data)) return undefined;

	const code = readField(data, "code");
	if (typeof code === "string" && isErrorCode(code)) return code;

	return undefined;
}

function getErrorParams(data: unknown): Record<string, string | number | boolean | null> | undefined {
	if (!isRecord(data)) return undefined;

	const source = readField(data, "params");
	if (!isRecord(source)) return undefined;

	let keys: string[];
	try {
		keys = Object.keys(source);
	} catch {
		return undefined;
	}

	const params: Record<string, string | number | boolean | null> = {};
	for (const key of keys) {
		const value = readField(source, key);
		if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null) {
			Object.defineProperty(params, key, { value, enumerable: true, writable: true, configurable: true });
		}
	}

	return Object.keys(params).length > 0 ? params : undefined;
}

const PROBLEM_ERROR_FIELDS = ["pointer", "parameter", "code", "detail"] as const;

function getErrorErrors(data: unknown): readonly ApiProblemError[] | undefined {
	if (!isRecord(data)) return undefined;

	const source = readField(data, "errors");
	if (!Array.isArray(source)) return undefined;

	let length: number;
	try {
		length = source.length;
	} catch {
		return undefined;
	}

	const errors: ApiProblemError[] = [];
	for (let index = 0; index < length; index += 1) {
		let item: unknown;
		try {
			item = source[index];
		} catch {
			continue;
		}
		if (!isRecord(item)) continue;

		const parsed: ApiProblemError = {};
		let usable = true;
		for (const field of PROBLEM_ERROR_FIELDS) {
			const value = readField(item, field);
			if (value === undefined) continue;
			if (field === "code") {
				// An uncatalogued field code is dropped; the other members survive.
				if (typeof value === "string" && isErrorCode(value)) parsed.code = value;
				continue;
			}
			if (typeof value !== "string") {
				usable = false;
				break;
			}
			parsed[field] = value;
		}
		if (usable && Object.keys(parsed).length > 0) errors.push(parsed);
	}

	return errors.length > 0 ? errors : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
