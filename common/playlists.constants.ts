// Schema-free on purpose: clients import these limits without pulling in elysia/typebox.

/** Most custom playlists one profile may own; the system default list does not count against it. */
export const MAX_PLAYLISTS_PER_PROFILE = 100;

/** Most items a custom playlist may hold. The system default list has no item cap. */
export const MAX_PLAYLIST_ITEMS = 500;
