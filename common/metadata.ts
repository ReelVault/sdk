import type { CatalogMediaType, ExternalIdentity } from "./media";
import { t } from "./schema-t";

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
	/**
	 * Genres linked to this title, when the caller carries them. The plugin
	 * test host's seeded items do, so `history.stats` can aggregate them into
	 * `topGenres` the way production joins the genre catalogue.
	 */
	genres?: Array<{ name: string }> | undefined;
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
