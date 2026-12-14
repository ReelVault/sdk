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
		return {
			name: this.name,
			message: this.message,
			category: this.category,
			code: this.code,
			params: this.params,
			cause: serializedCause(this),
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
 * The serialized `cause` for `toJSON()`: a cause with its own `toJSON()` (a
 * nested host error, a plugin service error) serializes through it, keeping
 * its code and context; any other error is just its name and message.
 *
 * A cause chain that loops back to the error being serialized would recurse
 * through nested `toJSON()` calls until the stack overflows; that link
 * degrades to `{ name, message }` instead, like the client errors. Walking
 * the chain first is enough: the owner appears in it before any node repeats.
 */
function serializedCause(owner: Error): Record<string, unknown> | undefined {
	const cause = owner.cause;
	if (!(cause instanceof Error)) return undefined;

	for (let current: unknown = cause, seen = new Set<Error>(); current instanceof Error && !seen.has(current); current = current.cause) {
		if (current === owner) return { name: cause.name, message: cause.message };
		seen.add(current);
	}

	return hasToJSON(cause) ? cause.toJSON() : { name: cause.name, message: cause.message };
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
