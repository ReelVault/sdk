import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const providerEntityTypes = [
	"movie",
	"tv_show",
	"collection",
	"company",
	"genre",
	"keyword",
	"person",
	"season",
	"episode",
] as const;

export const ProviderEntityTypeSchema = t.Union(
	providerEntityTypes.map((entityType) => t.Literal(entityType)),
	{ $id: "ProviderEntityType" },
);

export type ProviderEntityType = (typeof providerEntityTypes)[number];

export const ProviderSchema = EntitySchema(
	t.Object({
		id: t.String(),
		stableKey: t.String(),
		name: t.String(),
		entityType: ProviderEntityTypeSchema,
		externalId: t.String(),
	}),
	"Provider",
);

export type Provider = typeof ProviderSchema.static;
