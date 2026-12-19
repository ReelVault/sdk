import { SortQuerySchema } from "@sdk/common/contract/sorting";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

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

export const CompanySchema = EntitySchema(
	t.Object({
		id: t.String(),
		stableKey: t.String(),
		imageId: t.Nullable(t.String()),
		name: t.String(),
		originalName: t.Nullable(t.String()),
	}),
	"Company",
);

export type Company = typeof CompanySchema.static;

export const CreateCompanySchema = t.Object(
	{
		name: t.String({ minLength: 1 }),
	},
	{ $id: "CreateCompany" },
);

export type CreateCompany = typeof CreateCompanySchema.static;

export const UpdateCompanySchema = t.Partial(CreateCompanySchema, { $id: "UpdateCompany" });

export type UpdateCompany = typeof UpdateCompanySchema.static;

export const CompanyFiltersSchema = t.Object(
	{
		name: t.Optional(t.String()),
	},
	{ $id: "CompanyFilters" },
);

export type CompanyFilters = typeof CompanyFiltersSchema.static;

export const CompanySortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("name"), t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "CompanySorting" },
);

export type CompanySorting = typeof CompanySortingSchema.static;
