import { t } from "./schema-t";

/** What a catalog refresh touches: the whole record, or only its artwork. */
export const RefreshScopeSchema = t.Union([t.Literal("all"), t.Literal("images")], { $id: "RefreshScope" });

export type RefreshScope = typeof RefreshScopeSchema.static;

/** Body of `POST /people/:id/refresh` and `POST /episodes/:id/refresh`: the record and its artwork, or the artwork only. */
export const CatalogRefreshBodySchema = t.Object({ scope: RefreshScopeSchema }, { $id: "CatalogRefreshBody" });

export type CatalogRefreshBody = typeof CatalogRefreshBodySchema.static;
