import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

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

/**
 * The subtitle-track core: language, format and flags. The absolute server
 * path of an external track is administrator configuration
 * (`SubtitleEntityConfiguration`), never core; playback reads the public
 * `Subtitle` content URL instead.
 */
export const SubtitleEntitySchema = t.Object(
	{
		id: t.String(),
		mediaFileId: t.String(),
		language: t.String(),
		label: t.Nullable(t.String()),
		format: t.String(),
		type: t.Union([t.Literal("external"), t.Literal("embedded")]),
		streamIndex: t.Nullable(t.Integer({ minimum: 0 })),
		...SubtitleTrackFlagProperties,
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "SubtitleEntity" },
);

export type SubtitleEntity = typeof SubtitleEntitySchema.static;

/** Administrator-only fragment of a subtitle track: the absolute server path of an external file. */
export const SubtitleEntityConfigurationSchema = t.Object(
	{
		id: t.String(),
		filePath: t.Nullable(t.String()),
	},
	{ $id: "SubtitleEntityConfiguration" },
);

export type SubtitleEntityConfiguration = typeof SubtitleEntityConfigurationSchema.static;
