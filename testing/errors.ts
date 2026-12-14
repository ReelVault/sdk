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
		if (this.cause instanceof PluginTestHostError) {
			cause = this.cause.toJSON();
		} else if (this.cause instanceof Error) {
			cause = { name: this.cause.name, message: this.cause.message };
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
