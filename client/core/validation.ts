import { ReelVaultValidationError } from "./errors";

interface ValidationOptions {
	method?: string | undefined;
	url?: string | undefined;
}

/**
 * Guards against missing path parameters: empty segments and the stringified
 * `undefined`/`null` that a `$(param)` interpolation would produce. Dot
 * segments are refused alike: a bare `"."`/`".."` segment (raw, or reached by
 * decoding the segment once — `%2e%2e`) is collapsed by the URL parser into
 * the parent route, so it never addresses the resource the path names.
 * Dots inside a longer segment (`app.min.js`, `.hidden`) pass.
 */
export function assertValidPath(path: string, options: ValidationOptions = {}): void {
	// The leading "/" yields one empty first segment; any other empty one is a missing parameter (`/libraries//scan`).
	const segments = path.split("/").slice(1);
	const empty = segments.some((segment) => segment === "" || segment === "undefined" || segment === "null");
	if (empty) {
		throw new ReelVaultValidationError([{ path: "(path)", message: `Path contains a missing parameter: ${path}`, value: path }], options);
	}
	const dotSegment = segments.some((segment) => {
		if (segment === "." || segment === "..") return true;
		try {
			const decoded = decodeURIComponent(segment);
			return decoded === "." || decoded === "..";
		} catch {
			return false;
		}
	});
	if (dotSegment) {
		throw new ReelVaultValidationError([{ path: "(path)", message: `Path contains a dot segment: ${path}`, value: path }], options);
	}
}
