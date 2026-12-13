import { t } from "./schema-t";

/** A media type supported by ReelVault metadata providers. */
export const CatalogMediaTypeSchema = t.Union([t.Literal("movie"), t.Literal("tv_show")], { $id: "CatalogMediaType" });

export type CatalogMediaType = typeof CatalogMediaTypeSchema.static;
