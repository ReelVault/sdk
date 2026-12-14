import { ErrorCodeSchema } from "./errors";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

const TargetBase = {
	id: t.String({ minLength: 1, maxLength: 64 }),
	enabled: t.Boolean(),
	retentionCount: t.Integer({ minimum: 1, maximum: 100 }),
};

export const LocalTargetSchema = t.Object({ ...TargetBase, type: t.Literal("local"), dir: t.String() }, { $id: "LocalTarget" });

export const S3TargetSchema = t.Object(
	{
		...TargetBase,
		type: t.Literal("s3"),
		endpoint: t.String(),
		bucket: t.String(),
		region: t.String(),
		accessKeyId: t.String(),
		secretAccessKey: t.String(),
		prefix: t.String(),
		pathStyle: t.Boolean(),
	},
	{ $id: "S3Target" },
);

export const SftpTargetSchema = t.Object(
	{
		...TargetBase,
		type: t.Literal("sftp"),
		host: t.String(),
		port: t.Integer({ minimum: 1, maximum: 65535 }),
		username: t.String(),
		privateKeyPath: t.String(),
		remoteDir: t.String(),
		knownHostsPath: t.String(),
	},
	{ $id: "SftpTarget" },
);

/** A configured target; `secretAccessKey` is redacted in list responses. */
export const BackupTargetSchema = t.Union([LocalTargetSchema, S3TargetSchema, SftpTargetSchema], { $id: "BackupTarget" });

export type BackupTarget = typeof BackupTargetSchema.static;

export const BackupTargetStatusSchema = t.Object(
	{
		lastSuccessAt: t.Nullable(WireTimestamp),
		lastFailureAt: t.Nullable(WireTimestamp),
		lastErrorCode: t.Nullable(ErrorCodeSchema),
		ageMs: t.Nullable(t.Integer()),
	},
	{ $id: "BackupTargetStatus" },
);

export type BackupTargetStatus = typeof BackupTargetStatusSchema.static;

export const BackupTargetViewSchema = t.Object(
	{
		target: BackupTargetSchema,
		status: BackupTargetStatusSchema,
	},
	{ $id: "BackupTargetView" },
);

export type BackupTargetView = typeof BackupTargetViewSchema.static;

export const BackupTargetListSchema = t.Array(BackupTargetViewSchema, { $id: "BackupTargetList" });

export type BackupTargetList = typeof BackupTargetListSchema.static;

export const BackupTargetIdParamsSchema = t.Object({ id: t.String({ minLength: 1, maxLength: 64 }) }, { $id: "BackupTargetIdParams" });

export type BackupTargetIdParams = typeof BackupTargetIdParamsSchema.static;

export const BackupTargetResultSchema = t.Object(
	{
		id: t.String(),
		ok: t.Boolean(),
		code: t.Nullable(ErrorCodeSchema),
		fileName: t.Nullable(t.String()),
	},
	{ $id: "BackupTargetResult" },
);

export type BackupTargetResult = typeof BackupTargetResultSchema.static;

export type LocalTarget = typeof LocalTargetSchema.static;

export type S3Target = typeof S3TargetSchema.static;

export type SftpTarget = typeof SftpTargetSchema.static;
