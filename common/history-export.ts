import { t } from "elysia/type-system";

/** Formats the watch-history export route can stream. */
export const HistoryExportFormatSchema = t.Union([t.Literal("csv"), t.Literal("json")], { $id: "HistoryExportFormat" });

export type HistoryExportFormat = typeof HistoryExportFormatSchema.static;

/** Query of `GET /me/watched-history/export`; omitted date bounds mean the whole history. */
export const HistoryExportQuerySchema = t.Object(
	{
		format: t.Optional(HistoryExportFormatSchema),
		from: t.Optional(t.String({ maxLength: 64 })),
		to: t.Optional(t.String({ maxLength: 64 })),
	},
	{ $id: "HistoryExportQuery" },
);

export type HistoryExportQuery = typeof HistoryExportQuerySchema.static;
