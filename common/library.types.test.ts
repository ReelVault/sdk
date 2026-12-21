import { expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { checkProperty, custom } from "../tests/helpers/property.helper";
import { CreateLibraryPathSchema, CreateLibrarySchema, MetadataStorageModeSchema, UpdateLibrarySchema } from "./library.types";

const STORED_MODES = ["database", "sidecar", "database_and_sidecar"] as const;

/**
 * Values a client might send as `metadataStorageMode`: the three stored modes,
 * null (clear a per-path override), near-miss strings, and values of the wrong
 * type.
 */
const metadataMode = custom<unknown>((random) => {
	const roll = random();

	if (roll < 0.3) return STORED_MODES[Math.floor(random() * STORED_MODES.length)];
	if (roll < 0.5) return null;
	if (roll < 0.8) {
		const alphabet = "abcdeilmnorstuy_ ABCDEFG-012";
		const length = Math.floor(random() * 26);

		return Array.from({ length }, () => alphabet[Math.floor(random() * alphabet.length)] ?? "").join("");
	}

	const foreign: unknown[] = [0, 1, false, true, ["database"], { mode: "database" }];

	return foreign[Math.floor(random() * foreign.length)];
});

test("a per-path metadata storage mode accepts the three modes and null, and nothing else", () => {
	checkProperty(
		metadataMode,
		(mode) => {
			const accepted = mode === null || (typeof mode === "string" && (STORED_MODES as readonly string[]).includes(mode));
			const path = { path: "/media/movies", metadataStorageMode: mode };

			expect(Value.Check(CreateLibraryPathSchema, path)).toBe(accepted);
			expect(Value.Check(CreateLibrarySchema, { name: "Movies", type: "movies", paths: [path] })).toBe(accepted);
			expect(Value.Check(UpdateLibrarySchema, { paths: [path] })).toBe(accepted);
		},
		{ runs: 300, seed: 0x4c494252 },
	);
});

test("null clears a per-path override without becoming a stored mode", () => {
	expect(Value.Check(MetadataStorageModeSchema, null)).toBe(false);
	expect(Value.Check(CreateLibraryPathSchema, { path: "/media/movies" })).toBe(true);
	expect(Value.Check(CreateLibraryPathSchema, { path: "/media/movies", metadataStorageMode: null })).toBe(true);
});
