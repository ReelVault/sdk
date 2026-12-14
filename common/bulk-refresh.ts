import { t } from "./schema-t";

/** Ids refreshed by one bulk request (at most 50); a larger selection is sent as several requests. */
export const BulkRefreshIdsBodySchema = t.Object(
	{
		ids: t.Array(t.String({ minLength: 1, maxLength: 64 }), { minItems: 1, maxItems: 50 }),
	},
	{ $id: "BulkRefreshIdsBody" },
);

export type BulkRefreshIdsBody = typeof BulkRefreshIdsBodySchema.static;

/** One bulk refresh: the listed ids, or every record (`all: true`) where the resource offers a full refresh. */
export const BulkRefreshBodySchema = t.Union([BulkRefreshIdsBodySchema, t.Object({ all: t.Literal(true) })], {
	$id: "BulkRefreshBody",
});

export type BulkRefreshBody = typeof BulkRefreshBodySchema.static;
