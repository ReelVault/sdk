import { t } from "elysia";
import type { CatalogMediaType, ExternalIdentity } from "./media";
import { CatalogMediaTypeSchema } from "./providers";

/** Distinct non-empty catalog statuses, sorted, for the status filter. */
export const MetadataStatusesResponseSchema = t.Object(
	{
		statuses: t.Array(t.String()),
	},
	{ $id: "MetadataStatusesResponse" },
);

export type MetadataStatusesResponse = typeof MetadataStatusesResponseSchema.static;
export const GlobalSearchResponseTitlesItemSchema = t.Object(
	{
		id: t.String(),
		title: t.String(),
		type: CatalogMediaTypeSchema,
		imageId: t.Optional(t.Nullable(t.String())),
		imageUpdatedAt: t.Optional(t.Nullable(t.Date())),
	},
	{ $id: "GlobalSearchResponseTitlesItem" },
);

export type GlobalSearchResponseTitlesItem = typeof GlobalSearchResponseTitlesItemSchema.static;

export const GlobalSearchResponsePeopleItemSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		imageId: t.Optional(t.Nullable(t.String())),
		imageUpdatedAt: t.Optional(t.Nullable(t.Date())),
	},
	{ $id: "GlobalSearchResponsePeopleItem" },
);

export type GlobalSearchResponsePeopleItem = typeof GlobalSearchResponsePeopleItemSchema.static;

export const GlobalSearchResponseCollectionsItemSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		imageId: t.Optional(t.Nullable(t.String())),
		imageUpdatedAt: t.Optional(t.Nullable(t.Date())),
	},
	{ $id: "GlobalSearchResponseCollectionsItem" },
);

export type GlobalSearchResponseCollectionsItem = typeof GlobalSearchResponseCollectionsItemSchema.static;

export const GlobalSearchResponseGenresItemSchema = t.Object(
	{ id: t.String(), name: t.String() },
	{ $id: "GlobalSearchResponseGenresItem" },
);

export type GlobalSearchResponseGenresItem = typeof GlobalSearchResponseGenresItemSchema.static;

export const GlobalSearchResponseSchema = t.Object(
	{
		titles: t.Array(GlobalSearchResponseTitlesItemSchema),
		people: t.Array(GlobalSearchResponsePeopleItemSchema),
		collections: t.Array(GlobalSearchResponseCollectionsItemSchema),
		genres: t.Array(GlobalSearchResponseGenresItemSchema),
	},
	{ $id: "GlobalSearchResponse" },
);

export type GlobalSearchResponse = typeof GlobalSearchResponseSchema.static;

export type ArtworkKind = "poster" | "backdrop" | "logo" | "thumbnail" | "profile";

export interface Artwork {
	kind: ArtworkKind;
	url: string;
	width?: number | undefined;
	height?: number | undefined;
	language?: string | undefined;
}

/** Canonical metadata that a plugin may read without accessing the database. */
export interface MetadataItem {
	id: string;
	type: CatalogMediaType;
	title: string;
	originalTitle?: string | undefined;
	overview?: string | undefined;
	tagline?: string | undefined;
	releaseDate: string;
	status?: string | undefined;
	/**
	 * Content/advisory rating (e.g. `TV-MA`); null when unknown. Writable
	 * through `host.metadataWrite.update` when the host supports it; older
	 * servers omit it.
	 */
	contentRating?: string | null | undefined;
	externalIds: ExternalIdentity[];
}

export interface MetadataCandidate {
	type: CatalogMediaType;
	identity: ExternalIdentity;
	title: string;
	originalTitle?: string | undefined;
	overview?: string | undefined;
	tagline?: string | undefined;
	releaseDate?: string | undefined;
	artwork: Artwork[];
}

export const RematchMetadataSchema = t.Object(
	{
		providerId: t.String(),
		externalId: t.String(),
		/** Overwrites the fields an administrator locked as well. Locked fields keep their stored values by default. */
		overwriteLocked: t.Optional(t.Boolean()),
	},
	{ $id: "RematchMetadata" },
);

export const LinkMetadataProviderSchema = t.Object(
	{
		providerId: t.String(),
		externalId: t.String(),
	},
	{ $id: "LinkMetadataProvider" },
);
