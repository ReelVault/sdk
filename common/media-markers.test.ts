import { describe, expect, expectTypeOf, test } from "bun:test";

import {
	CreateMediaMarkerSchema,
	isMediaMarkerType,
	MediaMarkerSchema,
	type MediaMarkerSource,
	mediaMarkerSources,
	type MediaMarkerType,
	mediaMarkerTypes,
	validatePluginMarkers,
} from "./media-markers";

describe("media marker schema vocabulary", () => {
	test("schema literal unions match the shared type and source arrays", () => {
		const literalValues = (schema: { anyOf: Array<{ const: string }> }): string[] => schema.anyOf.map((entry) => entry.const);

		expect(literalValues(MediaMarkerSchema.properties.type)).toEqual([...mediaMarkerTypes]);
		expect(literalValues(CreateMediaMarkerSchema.properties.type)).toEqual([...mediaMarkerTypes]);
		expect(literalValues(MediaMarkerSchema.properties.source)).toEqual([...mediaMarkerSources]);
		expect(literalValues(CreateMediaMarkerSchema.properties.source)).toEqual([...mediaMarkerSources]);
		expectTypeOf<(typeof MediaMarkerSchema.static)["type"]>().toEqualTypeOf<MediaMarkerType>();
		expectTypeOf<(typeof CreateMediaMarkerSchema.static)["type"]>().toEqualTypeOf<MediaMarkerType>();
		expectTypeOf<(typeof MediaMarkerSchema.static)["source"]>().toEqualTypeOf<MediaMarkerSource>();
		expectTypeOf<(typeof CreateMediaMarkerSchema.static)["source"]>().toEqualTypeOf<MediaMarkerSource | undefined>();
	});
});

describe("plugin marker validation", () => {
	test("stamps the host-owned plugin source and id and preserves a valid range", () => {
		const result = validatePluginMarkers("my-plugin", [
			{
				type: "intro",
				startSeconds: 0,
				endSeconds: 0,
				label: "Opening",
				source: "manual",
				pluginId: "spoofed-plugin",
			},
		]);

		expect(result).toEqual({
			ok: true,
			markers: [
				{
					type: "intro",
					startSeconds: 0,
					endSeconds: 0,
					label: "Opening",
					source: "plugin",
					pluginId: "my-plugin",
				},
			],
		});
	});

	test("accepts every shared marker type and rejects unknown or non-string types", () => {
		for (const type of ["intro", "credits", "recap", "chapter", "highlight"] as const) {
			expect(isMediaMarkerType(type)).toBe(true);
			expect(validatePluginMarkers("my-plugin", [{ type, startSeconds: 0, endSeconds: 1 }]).ok).toBe(true);
		}
		expect(isMediaMarkerType("bogus")).toBe(false);
		expect(validatePluginMarkers("my-plugin", [{ type: "bogus", startSeconds: 0, endSeconds: 1 }])).toEqual({
			ok: false,
			reason: "invalid-marker",
			index: 0,
			type: "bogus",
		});
		expect(validatePluginMarkers("my-plugin", [{ type: 7, startSeconds: 0, endSeconds: 1 }])).toEqual({
			ok: false,
			reason: "invalid-marker",
			index: 0,
			type: 7,
		});
	});

	test("rejects negative, non-finite and inverted ranges", () => {
		const invalid = [
			{ type: "intro", startSeconds: -1, endSeconds: 5 },
			{ type: "intro", startSeconds: 0, endSeconds: Number.NaN },
			{ type: "intro", startSeconds: Number.POSITIVE_INFINITY, endSeconds: 5 },
			{ type: "intro", startSeconds: 10, endSeconds: 5 },
		];

		for (const marker of invalid) {
			expect(validatePluginMarkers("my-plugin", [marker])).toMatchObject({ ok: false, reason: "invalid-marker", index: 0 });
		}
	});

	test("rejects non-array input and non-record marker entries", () => {
		expect(validatePluginMarkers("my-plugin", "not-an-array")).toEqual({ ok: false, reason: "not-array" });
		expect(validatePluginMarkers("my-plugin", [null])).toEqual({
			ok: false,
			reason: "invalid-marker",
			index: 0,
			type: undefined,
		});
		expect(validatePluginMarkers("my-plugin", [{ type: "intro", startSeconds: 0, endSeconds: 1 }, 42])).toEqual({
			ok: false,
			reason: "invalid-marker",
			index: 1,
			type: undefined,
		});
	});
});
