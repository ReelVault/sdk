import { type TSchema, t } from "elysia";
import { PaginationMetaSchema } from "../pagination";

/**
 * Canonical 1.4.0 list envelope. Unlike the legacy `PaginatedResponseSchema`,
 * `hasMore` is required here and `facets` carries per-resource counts.
 * `extras` adds resource-specific counts or state without changing the envelope.
 */
export const PageResponseSchema = <T extends TSchema>(item: T, extras?: Record<string, TSchema>) =>
	t.Object({
		data: t.Array(item, { default: [] }),
		...PaginationMetaSchema.properties,
		hasMore: t.Boolean(),
		nextCursor: t.Optional(t.String()),
		facets: t.Optional(t.Record(t.String(), t.Unknown())),
		...extras,
	});
