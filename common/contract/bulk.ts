import type { Static, TSchema } from "@sinclair/typebox";

import { type ErrorCode, ErrorCodeSchema } from "../errors";
import { t } from "../schema-t";

/** One bulk request: the listed ids, or every record (`all: true`) where the route offers a full selection. */
export type BulkRequest<Id extends string = string> = { ids: Id[] } | { all: true };

/** The outcome of one id in a bulk request: applied (`ok`), refused (`error`, with `code`), left alone (`skipped`), or only previewed (`wouldApply`). */
export type BulkStatus = "ok" | "error" | "skipped" | "wouldApply";

/** The outcome of one id; `code` is set only when the id was not applied. */
export interface BulkItemResult<Id extends string = string> {
	id: Id;
	status: BulkStatus;
	code?: ErrorCode;
}

/** Counts of the per-item outcomes; `wouldApply` previews are not counted as applied. */
export interface BulkSummary {
	ok: number;
	failed: number;
	skipped: number;
}

/** The shared bulk envelope: a dry run returns this shape with nothing applied. */
export interface BulkResult<Id extends string = string> {
	dryRun: boolean;
	summary: BulkSummary;
	results: Array<BulkItemResult<Id>>;
}

export const BulkStatusSchema = t.Union([t.Literal("ok"), t.Literal("error"), t.Literal("skipped"), t.Literal("wouldApply")], {
	$id: "BulkStatus",
});

export const BulkSummarySchema = t.Object(
	{
		ok: t.Integer({ minimum: 0 }),
		failed: t.Integer({ minimum: 0 }),
		skipped: t.Integer({ minimum: 0 }),
	},
	{ $id: "BulkSummary" },
);

export const BulkItemResultSchema = t.Object(
	{
		id: t.String(),
		status: BulkStatusSchema,
		code: t.Optional(ErrorCodeSchema),
	},
	{ $id: "BulkItemResult" },
);

/** The `ids` selection of a bulk request, without the `all` alternative. */
export const BulkIdsSchema = t.Object(
	{
		ids: t.Array(t.String({ minLength: 1, maxLength: 64 }), { minItems: 1 }),
	},
	{ $id: "BulkIds" },
);

export type BulkIds = typeof BulkIdsSchema.static;

export const BulkRequestSchema = t.Union([BulkIdsSchema, t.Object({ all: t.Literal(true) }, { $id: "BulkAll" })], {
	$id: "BulkRequest",
});

export const BulkResultSchema = t.Object(
	{
		dryRun: t.Boolean(),
		summary: BulkSummarySchema,
		results: t.Array(BulkItemResultSchema),
	},
	{ $id: "BulkResult" },
);

type BulkItemSchemaStatic<E extends Record<string, TSchema>> = BulkItemResult & {
	[K in keyof E]: Static<E[K]>;
};

type BulkItemStatic<F extends TSchema> = TSchema & {
	static: BulkItemSchemaStatic<F["properties"]>;
};

function assertBulkItemSchema<F extends TSchema>(
	_schema: TSchema,
	_witness?: BulkItemSchemaStatic<F["properties"]>,
): asserts _schema is BulkItemStatic<F> {
	// Type-level narrowing of the runtime-built bulk item schema.
}

/**
 * A bulk item with resource-specific fields on top of `{ id, status, code? }`
 * (for example a plugin's `error` message or a curation item's `mediaFileId`).
 */
export function BulkItemResultSchemaWith<E extends Record<string, TSchema>>(extras: E, $id: string) {
	const schema = t.Object(
		{
			id: t.String(),
			status: BulkStatusSchema,
			code: t.Optional(ErrorCodeSchema),
			...extras,
		},
		{ $id },
	);

	assertBulkItemSchema<typeof schema>(schema);
	return schema;
}

type BulkResultSchemaStatic<T extends TSchema, E extends Record<string, TSchema>> = Omit<
	BulkResult<Static<T> extends { id: infer Id } ? (Id extends string ? Id : string) : string>,
	"results"
> & {
	results: Array<Static<T>>;
} & {
	[K in keyof E]: Static<E[K]>;
};

type BulkResultStatic<T extends TSchema, E extends Record<string, TSchema>> = TSchema & {
	static: BulkResultSchemaStatic<T, E>;
};

function assertBulkResultSchema<T extends TSchema, E extends Record<string, TSchema>>(
	_schema: TSchema,
	_witness?: BulkResultSchemaStatic<T, E>,
): asserts _schema is BulkResultStatic<T, E> {
	// Type-level narrowing of the runtime-built bulk result schema.
}

/**
 * The bulk envelope over a resource's item schema, with optional extra
 * envelope fields (for example a smart-download `plan`).
 */
export function BulkResultSchemaWith<T extends TSchema, E extends Record<string, TSchema>>(item: T, extras: E, $id?: string) {
	const schema = t.Object(
		{
			dryRun: t.Boolean(),
			summary: BulkSummarySchema,
			results: t.Array(item),
			...extras,
		},
		$id === undefined ? undefined : { $id },
	);

	assertBulkResultSchema<T, E>(schema);
	return schema;
}
