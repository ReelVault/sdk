import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

/** Flags every subtitle track carries, whichever schema describes the track. */
export const SubtitleTrackFlagProperties = {
	isDefault: t.Boolean(),
	isForced: t.Boolean(),
	isHearingImpaired: t.Boolean(),
	/** Machine-translated track; older servers omit it. */
	machineTranslated: t.Optional(t.Boolean()),
	/** Only the foreign-language parts carry subtitles; older servers omit it. */
	foreignPartsOnly: t.Optional(t.Boolean()),
	/** Frame rate of an image-based track, null when unknown; older servers omit it. */
	fps: t.Optional(t.Nullable(t.Number())),
};

export const SubtitleEntitySchema = EntitySchema(
	t.Object({
		id: t.String(),
		mediaFileId: t.String(),
		language: t.String(),
		label: t.Nullable(t.String()),
		format: t.String(),
		type: t.Union([t.Literal("external"), t.Literal("embedded")]),
		filePath: t.Nullable(t.String()),
		streamIndex: t.Nullable(t.Integer({ minimum: 0 })),
		...SubtitleTrackFlagProperties,
	}),
	"SubtitleEntity",
);

export type SubtitleEntity = typeof SubtitleEntitySchema.static;
