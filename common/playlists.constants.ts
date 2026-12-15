// Schema-free on purpose: clients import these limits without pulling in elysia/typebox.

/** Most custom playlists one profile may own; the system default list does not count against it. */
export const MAX_PLAYLISTS_PER_PROFILE = 100;

/** Most items a custom playlist may hold. The system default list has no item cap. */
export const MAX_PLAYLIST_ITEMS = 500;

/**
 * Most item ids a reorder request may carry. Matches the server's page bound for the system default list
 * (`DEFAULT_LIST_ITEMS_MAX_LIMIT` in `playlist-items.service.ts`): the default list has no item cap, so a
 * client that loaded a full page must be able to send every id back. The server still requires exactly the
 * visible items, so a custom list (capped at `MAX_PLAYLIST_ITEMS`) rejects any extra or unknown id.
 */
export const PLAYLIST_REORDER_MAX_ITEMS = 5000;
