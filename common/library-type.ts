import { t } from "elysia/type-system";

/**
 * The kind of a library. It lives in its own module because the library and media-file contracts both use it, and
 * `library.types.ts` already imports `media-file.types.ts`, so importing it from there would create a cycle.
 */
export const LibraryTypeSchema = t.Union([t.Literal("movies"), t.Literal("tv_shows"), t.Literal("local_videos")], { $id: "LibraryType" });

export type LibraryType = typeof LibraryTypeSchema.static;
