import { PaginationMetaSchema } from "./contract/pagination";
import { t } from "./schema-t";

export const AdminLogEntrySchema = t.Object(
	{
		levelName: t.String(),
		timestamp: t.String({ format: "date-time" }),
		module: t.Optional(t.String()),
		msg: t.Optional(t.String()),
		err: t.Optional(t.Unknown()),
		errorDetails: t.Optional(t.Unknown()),
	},
	{ $id: "AdminLogEntry", additionalProperties: true },
);

export type AdminLogEntry = typeof AdminLogEntrySchema.static;

export const AdminLogsPageSchema = t.Object(
	{
		...PaginationMetaSchema.properties,
		/** True when the requested file is larger than the served tail window. */
		truncated: t.Boolean(),
		/** Size of the served tail window in bytes (the server reads only the end of the file). */
		windowBytes: t.Integer({ minimum: 0 }),
		data: t.Array(AdminLogEntrySchema),
	},
	{ $id: "AdminLogsPage" },
);

export type AdminLogsPage = typeof AdminLogsPageSchema.static;

export const AdminLogFileInfoSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		type: t.Union([
			t.Literal("server"),
			t.Literal("ffmpeg-transcode"),
			t.Literal("ffmpeg-directstream"),
			t.Literal("ffmpeg"),
			t.Literal("other"),
		]),
		size: t.Integer({ minimum: 0 }),
		modifiedAt: t.String({ format: "date-time" }),
	},
	{ $id: "AdminLogFileInfo" },
);

export type AdminLogFileInfo = typeof AdminLogFileInfoSchema.static;
