import { t } from "elysia";

export const CurationReasonSchema = t.Union([
	t.Literal("recognition_failed"),
	t.Literal("type_mismatch"),
	t.Literal("no_metadata_match"),
	t.Literal("probe_failed"),
]);

export type CurationReason = typeof CurationReasonSchema.static;

export const CurationFindingSchema = t.Object(
	{
		libraryId: t.String(),
		filePath: t.String(),
		fileName: t.String(),
		reason: CurationReasonSchema,
		status: t.Union([t.Literal("active"), t.Literal("ignored")]),
		blocked: t.Boolean(),
	},
	{ description: "One file a scan could not ingest, with its curation state." },
);

export type CurationFinding = typeof CurationFindingSchema.static;

export const CurationFindingsQuerySchema = t.Object({
	page: t.Optional(t.Integer()),
	limit: t.Optional(t.Integer()),
	libraryId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
	status: t.Optional(t.Union([t.Literal("active"), t.Literal("ignored"), t.Literal("all")])),
	reason: t.Optional(CurationReasonSchema),
	q: t.Optional(t.String({ maxLength: 200 })),
	blocked: t.Optional(t.Boolean()),
});

export type CurationFindingsQuery = typeof CurationFindingsQuerySchema.static;

const CurationPathList = t.Array(t.String({ minLength: 1, maxLength: 1024 }), { minItems: 1, maxItems: 50 });

export const CurationMatchBodySchema = t.Object({
	libraryId: t.String({ minLength: 1, maxLength: 128 }),
	metadataId: t.String({ minLength: 1, maxLength: 128 }),
	filePaths: CurationPathList,
	dryRun: t.Optional(t.Boolean()),
});

export type CurationMatchBody = typeof CurationMatchBodySchema.static;

export const CurationBlockBodySchema = t.Object({
	libraryId: t.String({ minLength: 1, maxLength: 128 }),
	paths: CurationPathList,
	blocked: t.Boolean(),
	dryRun: t.Optional(t.Boolean()),
});

export type CurationBlockBody = typeof CurationBlockBodySchema.static;

export const CurationImportBodySchema = t.Object({
	libraryId: t.String({ minLength: 1, maxLength: 128 }),
	filePath: t.String({ minLength: 1, maxLength: 1024 }),
	metadataId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
	title: t.Optional(t.String({ minLength: 1, maxLength: 300 })),
});

export type CurationImportBody = typeof CurationImportBodySchema.static;

export const CurationItemResultSchema = t.Object({
	id: t.String(),
	ok: t.Boolean(),
	code: t.Optional(t.String()),
	mediaFileId: t.Optional(t.Union([t.String(), t.Null()])),
});

export type CurationItemResult = typeof CurationItemResultSchema.static;

export const CurationMatchResultSchema = t.Object({ metadataId: t.String(), results: t.Array(CurationItemResultSchema) });

export type CurationMatchResult = typeof CurationMatchResultSchema.static;

export const CurationBlockResultSchema = t.Object({ results: t.Array(CurationItemResultSchema), changedPaths: t.Array(t.String()) });

export type CurationBlockResult = typeof CurationBlockResultSchema.static;

export const CurationImportResultSchema = t.Object({
	metadataId: t.String(),
	mediaFileId: t.Union([t.String(), t.Null()]),
	created: t.Boolean(),
});

export type CurationImportResult = typeof CurationImportResultSchema.static;
