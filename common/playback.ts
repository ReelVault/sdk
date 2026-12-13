import { t } from "elysia/type-system";
import type { PlaybackArtifactKind } from "./playback.constants";

export type { PlaybackArtifactKind } from "./playback.constants";
export { playbackArtifactKinds } from "./playback.constants";

export const PlaybackArtifactSchema = t.Object(
	{
		id: t.String(),
		mediaFileId: t.String(),
		pluginId: t.String(),
		kind: t.Union([t.Literal("trickplay"), t.Literal("chapters"), t.Literal("preview"), t.Literal("waveform")]),
		url: t.String(),
		contentType: t.String(),
		createdAt: t.String({ format: "date-time" }),
	},
	{ $id: "PlaybackArtifact" },
);

export type PlaybackArtifact = typeof PlaybackArtifactSchema.static;

export interface PlaybackArtifactWrite {
	mediaFileId: string;
	kind: PlaybackArtifactKind;
	contentType: string;
	content: Blob | Uint8Array;
}
