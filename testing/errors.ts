type ErrorCategory = "validation" | "not_found" | "forbidden" | "conflict" | "too_many_requests" | "internal";

/** A production-shaped error: code and category are what a plugin can branch on. */
export class PluginTestHostError extends Error {
	readonly category: ErrorCategory;
	readonly code: string;
	readonly params?: Record<string, string | number> | undefined;

	constructor(category: ErrorCategory, code: string, message: string, cause?: Error, params?: Record<string, string | number>) {
		super(message, cause === undefined ? undefined : { cause });
		this.name = "PluginTestHostError";
		this.category = category;
		this.code = code;
		this.params = params;
	}

	toJSON(): Record<string, unknown> {
		let cause: unknown;
		if (this.cause instanceof Error) {
			// A cause with its own `toJSON()` (a nested host error, a plugin
			// service error) serializes through it, keeping its code and
			// context; any other error is just its name and message.
			cause = hasToJSON(this.cause) ? this.cause.toJSON() : { name: this.cause.name, message: this.cause.message };
		}

		return {
			name: this.name,
			message: this.message,
			category: this.category,
			code: this.code,
			params: this.params,
			cause,
		};
	}
}

interface SerializableError extends Error {
	toJSON(): Record<string, unknown>;
}

function hasToJSON(error: Error): error is SerializableError {
	return "toJSON" in error && typeof error.toJSON === "function";
}

export function fail(
	category: ErrorCategory,
	code: string,
	message: string,
	causeOrParams?: Error | Record<string, string | number>,
	params?: Record<string, string | number>,
): never {
	if (causeOrParams instanceof Error) throw new PluginTestHostError(category, code, message, causeOrParams, params);
	throw new PluginTestHostError(category, code, message, undefined, causeOrParams);
}
