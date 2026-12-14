import { CatalogMediaTypeSchema } from "./catalog-media-type";
import { t } from "./schema-t";

export { CatalogMediaTypeSchema } from "./catalog-media-type";

export const MetadataProviderStatusSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		version: t.String(),
		pluginId: t.String(),
	},
	{ $id: "MetadataProviderStatus" },
);

export type MetadataProviderStatus = typeof MetadataProviderStatusSchema.static;

export const MetadataProviderConfigurationSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		version: t.String(),
		pluginId: t.String(),
		priority: t.Integer({ minimum: 0 }),
		enabled: t.Boolean(),
	},
	{ $id: "MetadataProviderConfiguration" },
);

export type MetadataProviderConfiguration = typeof MetadataProviderConfigurationSchema.static;

export const ReorderMetadataProvidersSchema = t.Object(
	{
		providerIds: t.Array(t.String({ minLength: 1 }), { minItems: 1 }),
	},
	{ $id: "ReorderMetadataProviders" },
);

/**
 * Either a title (with optional year) or a providerId + externalId pair must be
 * provided — enforced in the service, not here: clients may send empty strings
 * for the unused mode, and the wire schema must not reject those outright.
 */
export const MetadataProviderSearchRequestSchema = t.Object(
	{
		type: CatalogMediaTypeSchema,
		title: t.Optional(t.String()),
		year: t.Optional(t.IntegerString({ minimum: 1888, maximum: 3000 })),
		providerId: t.Optional(t.String()),
		externalId: t.Optional(t.String()),
	},
	{ $id: "MetadataProviderSearchRequest" },
);

export type MetadataProviderSearchRequest = typeof MetadataProviderSearchRequestSchema.static;

/** Query of `GET /lookup/metadata`: a title search (`q`, optional `year`) or an id lookup (`providerId` + `externalId`). */
export const MetadataLookupQuerySchema = t.Object(
	{
		type: CatalogMediaTypeSchema,
		q: t.Optional(t.String({ description: "Title to search for across the enabled metadata providers." })),
		year: t.Optional(t.Numeric({ minimum: 1888, maximum: 3000, description: "Release year that narrows a title search." })),
		providerId: t.Optional(t.String({ description: "Provider to look an external id up in." })),
		externalId: t.Optional(t.String({ description: "Id of the title at `providerId`." })),
	},
	{ $id: "MetadataLookupQuery" },
);

export type MetadataLookupQuery = typeof MetadataLookupQuerySchema.static;

export const MetadataProviderSearchResultSchema = t.Object(
	{
		externalId: t.String(),
		title: t.String(),
		releaseDate: t.String(),
		posterPath: t.Optional(t.String()),
	},
	{ $id: "MetadataProviderSearchResult" },
);

export const MetadataProviderSearchResponseSchema = t.Object(
	{
		providerId: t.String(),
		results: t.Array(MetadataProviderSearchResultSchema),
	},
	{ $id: "MetadataProviderSearchResponse" },
);

export type MetadataProviderSearchResponse = typeof MetadataProviderSearchResponseSchema.static;
