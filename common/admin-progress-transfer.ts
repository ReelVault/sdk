import { t } from "elysia";

export const SeriesProgressTransferModeSchema = t.Union([t.Literal("copy"), t.Literal("move")], { $id: "SeriesProgressTransferMode" });

export type SeriesProgressTransferMode = typeof SeriesProgressTransferModeSchema.static;

export const SeriesProgressTransferBodySchema = t.Object(
	{
		sourceProfileId: t.String({ minLength: 1 }),
		targetProfileId: t.String({ minLength: 1 }),
		metadataId: t.String({ minLength: 1 }),
		mode: SeriesProgressTransferModeSchema,
		dryRun: t.Optional(t.Boolean({ description: "Report what the transfer would change and write nothing." })),
	},
	{ $id: "SeriesProgressTransferBody" },
);

export type SeriesProgressTransferBody = typeof SeriesProgressTransferBodySchema.static;

export const ProgressTransferCountsSchema = t.Object(
	{
		progressCopied: t.Integer(),
		progressUpdated: t.Integer(),
		progressSkipped: t.Integer(),
		historyCopied: t.Integer(),
		historyUpdated: t.Integer(),
		historySkipped: t.Integer(),
		sourceProgressDeleted: t.Integer(),
		sourceHistoryDeleted: t.Integer(),
	},
	{ $id: "ProgressTransferCounts" },
);

export type ProgressTransferCounts = typeof ProgressTransferCountsSchema.static;

/** Collisions are settled by newest watched date; equal dates keep the target. */
export const ProgressTransferCollisionRuleSchema = t.Literal("newest_watched_at_wins");

export type ProgressTransferCollisionRule = typeof ProgressTransferCollisionRuleSchema.static;

export const SeriesProgressTransferPreviewSchema = t.Object(
	{
		sourceProfileId: t.String(),
		targetProfileId: t.String(),
		metadataId: t.String(),
		mode: SeriesProgressTransferModeSchema,
		collisionRule: ProgressTransferCollisionRuleSchema,
		dryRun: t.Literal(true),
		counts: ProgressTransferCountsSchema,
	},
	{ $id: "SeriesProgressTransferPreview" },
);

export type SeriesProgressTransferPreview = typeof SeriesProgressTransferPreviewSchema.static;

export const SeriesProgressTransferResultSchema = t.Object(
	{
		sourceProfileId: t.String(),
		targetProfileId: t.String(),
		metadataId: t.String(),
		mode: SeriesProgressTransferModeSchema,
		collisionRule: ProgressTransferCollisionRuleSchema,
		applied: t.Literal(true),
		counts: ProgressTransferCountsSchema,
	},
	{ $id: "SeriesProgressTransferResult" },
);

export type SeriesProgressTransferResult = typeof SeriesProgressTransferResultSchema.static;
