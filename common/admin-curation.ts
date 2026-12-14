import { PaginationQuerySchema } from "./contract/pagination";
import { ErrorCodeSchema } from "./errors";
import { MediaFileAuditReasonSchema } from "./media-file.types";
import { MetadataProviderSearchResponseSchema } from "./metadata-providers";
import { t } from "./schema-t";

/**
 * Where a finding came from: `scan` — a file a scan could not ingest; `audit` — an imported file whose
 * metadata match looks wrong; `decode` — a file FFmpeg reported decode errors for.
 */
export const CurationSourceSchema = t.Union([t.Literal("scan"), t.Literal("audit"), t.Literal("decode")], { $id: "CurationSource" });

export type CurationSource = typeof CurationSourceSchema.static;

export const CurationReasonSchema = t.Union(
	[
		t.Literal("recognition_failed"),
		t.Literal("type_mismatch"),
		t.Literal("no_metadata_match"),
		t.Literal("probe_failed"),
		t.Literal("suspect_match"),
		t.Literal("decode_errors"),
	],
	{ $id: "CurationReason" },
);

export type CurationReason = typeof CurationReasonSchema.static;

/** `active` findings need attention; `ignored` ones leave that list until restored, and later runs keep them ignored. */
export const CurationStatusSchema = t.Union([t.Literal("active"), t.Literal("ignored")], { $id: "CurationStatus" });

export type CurationStatus = typeof CurationStatusSchema.static;
export const CurationSuspectCurrentMetadataSchema = t.Object(
	{
		id: t.String(),
		title: t.String(),
		originalTitle: t.Nullable(t.String()),
		releaseDate: t.Nullable(t.String()),
		matchScore: t.Nullable(t.Number()),
		seasonNumber: t.Nullable(t.Number()),
		episodeNumber: t.Nullable(t.Number()),
	},
	{ $id: "CurationSuspectCurrentMetadata" },
);

export type CurationSuspectCurrentMetadata = typeof CurationSuspectCurrentMetadataSchema.static;

export const CurationSuspectRecognizedSchema = t.Object(
	{
		title: t.String(),
		year: t.Nullable(t.Number()),
		season: t.Nullable(t.Number()),
		episode: t.Nullable(t.Number()),
	},
	{ $id: "CurationSuspectRecognized" },
);

export type CurationSuspectRecognized = typeof CurationSuspectRecognizedSchema.static;

/** Why the audit doubts an imported file's metadata match: what the file name says against what is assigned. */
export const CurationSuspectSchema = t.Object(
	{
		currentMetadata: CurationSuspectCurrentMetadataSchema,
		recognized: CurationSuspectRecognizedSchema,
		reasons: t.Array(MediaFileAuditReasonSchema),
		similarityScore: t.Number(),
	},
	{ $id: "CurationSuspect" },
);

export type CurationSuspect = typeof CurationSuspectSchema.static;

export const CurationFindingSchema = t.Object(
	{
		libraryId: t.String(),
		filePath: t.String(),
		fileName: t.String(),
		source: CurationSourceSchema,
		reason: CurationReasonSchema,
		status: CurationStatusSchema,
		blocked: t.Boolean(),
		/** The imported file an `audit` or `decode` finding is about; null for `scan` findings. */
		mediaFileId: t.Nullable(t.String()),
		/** Set for `audit` findings only. */
		suspect: t.Nullable(CurationSuspectSchema),
		/** FFmpeg's decode messages, as it printed them; set for `decode` findings only. */
		decodeErrors: t.Nullable(t.String()),
	},
	{ $id: "CurationFinding", description: "One file that needs an administrator's attention, with its curation state." },
);

export type CurationFinding = typeof CurationFindingSchema.static;

export const CurationFindingsQuerySchema = t.Object(
	{
		...PaginationQuerySchema.properties,
		libraryId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
		status: t.Optional(t.Union([t.Literal("active"), t.Literal("ignored"), t.Literal("all")])),
		source: t.Optional(CurationSourceSchema),
		reason: t.Optional(CurationReasonSchema),
		q: t.Optional(t.String({ maxLength: 200 })),
		blocked: t.Optional(t.Boolean()),
	},
	{ $id: "CurationFindingsQuery" },
);

export type CurationFindingsQuery = typeof CurationFindingsQuerySchema.static;

const CurationPathList = t.Array(t.String({ minLength: 1, maxLength: 1024 }), { minItems: 1, maxItems: 50 });

export const CurationMatchBodySchema = t.Object(
	{
		libraryId: t.String({ minLength: 1, maxLength: 128 }),
		metadataId: t.String({ minLength: 1, maxLength: 128 }),
		filePaths: CurationPathList,
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "CurationMatchBody" },
);

export type CurationMatchBody = typeof CurationMatchBodySchema.static;

export const CurationBlockBodySchema = t.Object(
	{
		libraryId: t.String({ minLength: 1, maxLength: 128 }),
		paths: CurationPathList,
		blocked: t.Boolean(),
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "CurationBlockBody" },
);

export type CurationBlockBody = typeof CurationBlockBodySchema.static;

/** Ignores findings of one source until they are restored (`ignored: false`). */
export const CurationIgnoreBodySchema = t.Object(
	{
		libraryId: t.String({ minLength: 1, maxLength: 128 }),
		source: CurationSourceSchema,
		filePaths: CurationPathList,
		ignored: t.Boolean(),
	},
	{ $id: "CurationIgnoreBody" },
);

export type CurationIgnoreBody = typeof CurationIgnoreBodySchema.static;

export const CurationCandidatesQuerySchema = t.Object(
	{
		libraryId: t.String({ minLength: 1, maxLength: 128 }),
		filePath: t.String({ minLength: 1, maxLength: 1024 }),
	},
	{ $id: "CurationCandidatesQuery" },
);

export type CurationCandidatesQuery = typeof CurationCandidatesQuerySchema.static;

/**
 * What the providers return for the title parsed from a scan finding's file name. Searched on request only;
 * `searchTitle` is null when the name yields no title, and `candidates` is empty unless the finding is
 * `no_metadata_match`.
 */
export const CurationCandidatesResponseSchema = t.Object(
	{
		searchTitle: t.Nullable(t.String()),
		searchYear: t.Nullable(t.Integer()),
		candidates: t.Array(MetadataProviderSearchResponseSchema),
	},
	{ $id: "CurationCandidatesResponse" },
);

export type CurationCandidatesResponse = typeof CurationCandidatesResponseSchema.static;

/** Queues an FFmpeg decode check over the libraries' video files; files with errors become `decode` findings. */
export const CurationDecodeCheckBodySchema = t.Object(
	{
		libraryIds: t.Array(t.String({ minLength: 1, maxLength: 128 }), { minItems: 1, maxItems: 50 }),
	},
	{ $id: "CurationDecodeCheckBody" },
);

export type CurationDecodeCheckBody = typeof CurationDecodeCheckBodySchema.static;

export const CurationImportBodySchema = t.Object(
	{
		libraryId: t.String({ minLength: 1, maxLength: 128 }),
		filePath: t.String({ minLength: 1, maxLength: 1024 }),
		metadataId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
		title: t.Optional(t.String({ minLength: 1, maxLength: 300 })),
	},
	{ $id: "CurationImportBody" },
);

export type CurationImportBody = typeof CurationImportBodySchema.static;

export const CurationItemResultSchema = t.Object(
	{
		id: t.String(),
		ok: t.Boolean(),
		code: t.Optional(ErrorCodeSchema),
		mediaFileId: t.Optional(t.Union([t.String(), t.Null()])),
	},
	{ $id: "CurationItemResult" },
);

export type CurationItemResult = typeof CurationItemResultSchema.static;

export const CurationMatchResultSchema = t.Object(
	{ metadataId: t.String(), results: t.Array(CurationItemResultSchema) },
	{ $id: "CurationMatchResult" },
);

export type CurationMatchResult = typeof CurationMatchResultSchema.static;

export const CurationIgnoreResultSchema = t.Object({ results: t.Array(CurationItemResultSchema) }, { $id: "CurationIgnoreResult" });

export type CurationIgnoreResult = typeof CurationIgnoreResultSchema.static;

export const CurationBlockResultSchema = t.Object(
	{ results: t.Array(CurationItemResultSchema), changedPaths: t.Array(t.String()) },
	{ $id: "CurationBlockResult" },
);

export type CurationBlockResult = typeof CurationBlockResultSchema.static;

export const CurationImportResultSchema = t.Object(
	{
		metadataId: t.String(),
		mediaFileId: t.Union([t.String(), t.Null()]),
		created: t.Boolean(),
	},
	{ $id: "CurationImportResult" },
);

export type CurationImportResult = typeof CurationImportResultSchema.static;
