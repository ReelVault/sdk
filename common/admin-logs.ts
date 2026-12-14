import type { SelectFields } from "./contract/fields";
import type { Page } from "./contract/page";
import { PaginationMetaSchema } from "./contract/pagination";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const AdminLogEntrySchema = t.Object(
	{
		levelName: t.String(),
		timestamp: WireTimestamp,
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

/** A `GET /admin/logs` page with the caller's field projection applied to each row. */
export type AdminLogsPage<F extends string = string> = Page<SelectFields<AdminLogEntry, F>> & {
	truncated: boolean;
	windowBytes: number;
};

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
		modifiedAt: WireTimestamp,
	},
	{ $id: "AdminLogFileInfo" },
);

export type AdminLogFileInfo = typeof AdminLogFileInfoSchema.static;
