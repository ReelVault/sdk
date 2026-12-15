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

// Explicit tuple, not `.map(t.Literal)`: an array union widens to `TUnion<TLiteral<...>[]>` in the
// emitted declarations, which collapses Elysia's derived types to `never` in consumers.
export const ProviderEntityTypeSchema = t.Union(
	[
		t.Literal("movie"),
		t.Literal("tv_show"),
		t.Literal("collection"),
		t.Literal("company"),
		t.Literal("genre"),
		t.Literal("keyword"),
		t.Literal("person"),
		t.Literal("season"),
		t.Literal("episode"),
	],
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
