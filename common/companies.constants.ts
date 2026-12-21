/** Default page size for `GET /companies/:companyId/metadata` when `limit` is omitted. */
export const COMPANY_METADATA_DEFAULT_LIMIT = 100;

/** Maximum page size for `GET /companies/:companyId/metadata`; larger integer limits are clamped to it. */
export const COMPANY_METADATA_MAX_LIMIT = 100;

/**
 * Query for a company's catalog titles. `limit` is an integer count: the server
 * defaults it to {@link COMPANY_METADATA_DEFAULT_LIMIT} and clamps it to
 * `1..COMPANY_METADATA_MAX_LIMIT` — a fractional value is rejected rather
 * than clamped.
 */
export interface CompanyMetadataQuery {
	limit?: number;
}

/**
 * Applies the server's `1..COMPANY_METADATA_MAX_LIMIT` clamp to an integer
 * limit; a non-integer passes through for the server's validation refusal.
 */
export function clampCompanyMetadataLimit(limit: number): number {
	if (!Number.isInteger(limit)) return limit;

	return Math.min(Math.max(limit, 1), COMPANY_METADATA_MAX_LIMIT);
}
