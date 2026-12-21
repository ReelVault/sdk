import { SortQuerySchema } from "@sdk/common/contract/sorting";

import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export {
	COMPANY_METADATA_DEFAULT_LIMIT,
	COMPANY_METADATA_MAX_LIMIT,
	type CompanyMetadataQuery,
	clampCompanyMetadataLimit,
} from "./companies.constants";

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
