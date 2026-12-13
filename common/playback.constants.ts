// Schema-free on purpose: plugin hooks and the test host import these without pulling in elysia/typebox schemas.

export const playbackArtifactKinds = ["trickplay", "chapters", "preview", "waveform"] as const;

export type PlaybackArtifactKind = (typeof playbackArtifactKinds)[number];
