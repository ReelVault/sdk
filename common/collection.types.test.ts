import { describe, expect, test } from "bun:test";

import { COLLECTION_ITEMS_SORT, type CollectionItemsSort, type CollectionSortMode } from "./collection.types";
import { COLLECTION_ITEMS_SORT as COLLECTION_ITEMS_SORT_BARREL } from "./index";
import type { MetadataSorting } from "./metadata.types";

describe("COLLECTION_ITEMS_SORT", () => {
	test("maps every collection sort mode to its server MetadataSorting sort", () => {
		expect(COLLECTION_ITEMS_SORT).toEqual({
			release_date: { sortBy: "releaseDate", sortOrder: "asc" },
			manual: { sortBy: "collectionOrder", sortOrder: "asc" },
			alphabetical: { sortBy: "sortTitle", sortOrder: "asc" },
			recently_added: { sortBy: "recentlyAdded", sortOrder: "desc" },
		});
	});

	test("covers exactly the four collection sort modes and rides the common barrel", () => {
		const modes: CollectionSortMode[] = ["release_date", "manual", "alphabetical", "recently_added"];
		expect(Object.keys(COLLECTION_ITEMS_SORT).toSorted()).toEqual([...modes].toSorted());
		expect(COLLECTION_ITEMS_SORT_BARREL).toBe(COLLECTION_ITEMS_SORT);
	});

	test("every entry is a MetadataSorting-shaped sort clients can send as-is", () => {
		const sorts: MetadataSorting[] = Object.values(COLLECTION_ITEMS_SORT);
		const manual: CollectionItemsSort = COLLECTION_ITEMS_SORT.manual;
		expect(sorts).toHaveLength(4);
		expect(manual).toEqual({ sortBy: "collectionOrder", sortOrder: "asc" });
		for (const sort of sorts) {
			expect(sort.sortBy).toBeDefined();
			expect(sort.sortOrder).toBeDefined();
		}
	});
});
