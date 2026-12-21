import { describe, expect, expectTypeOf, test } from "bun:test";

import {
	isMetadataImageKind,
	METADATA_IMAGE_KINDS,
	type MetadataImageKind,
	type MetadataImageType,
	MetadataImageTypeSchema,
} from "./metadata-images";

describe("metadata image kinds", () => {
	test("the kinds are the selectable types plus thumbnail, and the guard agrees", () => {
		expect([...METADATA_IMAGE_KINDS]).toEqual(["poster", "backdrop", "logo", "thumbnail"]);
		expect(MetadataImageTypeSchema.anyOf.map((entry) => entry.const)).toEqual(["poster", "backdrop", "logo"]);
		expectTypeOf<MetadataImageType>().toEqualTypeOf<"poster" | "backdrop" | "logo">();
		expectTypeOf<MetadataImageKind>().toEqualTypeOf<(typeof METADATA_IMAGE_KINDS)[number]>();

		for (const kind of METADATA_IMAGE_KINDS) {
			expect(isMetadataImageKind(kind)).toBe(true);
		}
		expect(isMetadataImageKind("banner")).toBe(false);
		expect(isMetadataImageKind("")).toBe(false);
	});
});
