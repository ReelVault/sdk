import type { CollectionSortMode } from "./collection.types";
import type { MetadataSorting } from "./metadata.types";

/** The server sort (`MetadataSorting` keys) the items of a collection are listed with. */
export interface CollectionItemsSort {
	sortBy: NonNullable<MetadataSorting["sortBy"]>;
	sortOrder: NonNullable<MetadataSorting["sortOrder"]>;
}

/**
 * The `MetadataSorting` sort for each collection sort mode: the one mapping
 * every client sends when listing a collection's items. Alphabetical sorts by
 * `sortTitle` (the server falls back to `title` when no override is set),
 * never by raw `title`.
 */
export const COLLECTION_ITEMS_SORT: Record<CollectionSortMode, CollectionItemsSort> = {
	release_date: { sortBy: "releaseDate", sortOrder: "asc" },
	manual: { sortBy: "collectionOrder", sortOrder: "asc" },
	alphabetical: { sortBy: "sortTitle", sortOrder: "asc" },
	recently_added: { sortBy: "recentlyAdded", sortOrder: "desc" },
};
