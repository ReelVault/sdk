import { MaintenancePreviewResponseSchema } from "./admin-maintenance";
import { ResourceActionsSchema } from "./contract/actions";
import { PaginationMetaSchema } from "./contract/pagination";
import { ErrorCodeSchema } from "./errors";
import { t } from "./schema-t";

export const AdminUpdateAssetSchema = t.Object(
	{
		name: t.String(),
		url: t.String(),
		size: t.Integer({ minimum: 0 }),
	},
	{ $id: "AdminUpdateAsset" },
);

export type AdminUpdateAsset = typeof AdminUpdateAssetSchema.static;

export const AdminUpdateReleaseSchema = t.Object(
	{
		version: t.String(),
		name: t.String(),
		url: t.String(),
		publishedAt: t.Nullable(t.String({ format: "date-time" })),
		notes: t.Nullable(t.String()),
		/** Web releases only — the oldest server version this UI is compatible with. */
		minServerVersion: t.Nullable(t.String()),
		assets: t.Array(AdminUpdateAssetSchema),
	},
	{ $id: "AdminUpdateRelease" },
);

export type AdminUpdateRelease = typeof AdminUpdateReleaseSchema.static;

export const AdminUpdateTargetSchema = t.Union([t.Literal("server"), t.Literal("web")], { $id: "AdminUpdateTarget" });

export type AdminUpdateTarget = typeof AdminUpdateTargetSchema.static;

export const AdminUpdateJobStateSchema = t.Object(
	{
		target: AdminUpdateTargetSchema,
		state: t.Union([
			t.Literal("downloading"),
			t.Literal("verifying"),
			t.Literal("extracting"),
			t.Literal("swapping"),
			t.Literal("restarting"),
		]),
		progressPercent: t.Integer({ minimum: 0, maximum: 100 }),
		message: t.Nullable(t.String()),
		startedAt: t.String({ format: "date-time" }),
	},
	{ $id: "AdminUpdateJobState" },
);

export type AdminUpdateJobState = typeof AdminUpdateJobStateSchema.static;

/** Where the server runs: a container engine (if any), whether it runs without root, and how systemd manages it. */
export const AdminUpdateEnvironmentSchema = t.Object(
	{
		container: t.Nullable(t.Union([t.Literal("docker"), t.Literal("podman")])),
		rootless: t.Boolean(),
		systemd: t.Nullable(t.Union([t.Literal("user"), t.Literal("system")])),
	},
	{ $id: "AdminUpdateEnvironment" },
);

export type AdminUpdateEnvironment = typeof AdminUpdateEnvironmentSchema.static;

/**
 * How the running server's API contract compares with the installed web UI's. `server_newer` means the UI must be
 * updated; `web_newer` is harmless; `updating` means a combined install is replacing both components.
 */
export const AdminUpdateContractCompatibilitySchema = t.Union(
	[t.Literal("matching"), t.Literal("server_newer"), t.Literal("web_newer"), t.Literal("updating")],
	{ $id: "AdminUpdateContractCompatibility" },
);

export type AdminUpdateContractCompatibility = typeof AdminUpdateContractCompatibilitySchema.static;

export const AdminUpdateStatusSchema = t.Object(
	{
		serverVersion: t.String(),
		webVersion: t.Nullable(t.String()),
		serverUpdateAvailable: t.Boolean(),
		webUpdateAvailable: t.Boolean(),
		webRequiresServerUpdate: t.Boolean(),
		serverLatest: t.Nullable(AdminUpdateReleaseSchema),
		webLatest: t.Nullable(AdminUpdateReleaseSchema),
		installType: t.Union([t.Literal("archive"), t.Literal("docker"), t.Literal("dev")]),
		flavor: t.Nullable(t.Union([t.Literal("default"), t.Literal("full")])),
		environment: AdminUpdateEnvironmentSchema,
		serverRollbackAvailable: t.Boolean(),
		webRollbackAvailable: t.Boolean(),
		lastCheckedAt: t.Nullable(t.String({ format: "date-time" })),
		serverLastErrorCode: t.Nullable(ErrorCodeSchema),
		webLastErrorCode: t.Nullable(ErrorCodeSchema),
		job: t.Nullable(AdminUpdateJobStateSchema),
		/** Server-owned policy for install/rollback/cancel; `job` already carries the lifecycle state. */
		actions: t.Optional(ResourceActionsSchema),
		/** Absent from servers older than 1.5.0, which only report exact version matches. */
		contractCompatibility: t.Optional(AdminUpdateContractCompatibilitySchema),
	},
	{ $id: "AdminUpdateStatus" },
);

export type AdminUpdateStatus = typeof AdminUpdateStatusSchema.static;

/** One install or rollback run; `finishedAt` stays null while it runs. */
export const AdminUpdateHistoryEntrySchema = t.Object(
	{
		id: t.String(),
		action: t.Union([t.Literal("install"), t.Literal("rollback")]),
		target: AdminUpdateTargetSchema,
		status: t.Union([t.Literal("running"), t.Literal("succeeded"), t.Literal("failed"), t.Literal("cancelled")]),
		fromVersion: t.Nullable(t.String()),
		toVersion: t.String(),
		errorMessage: t.Nullable(t.String()),
		actorUserId: t.Nullable(t.String()),
		startedAt: t.String({ format: "date-time" }),
		finishedAt: t.Nullable(t.String({ format: "date-time" })),
	},
	{ $id: "AdminUpdateHistoryEntry" },
);

export type AdminUpdateHistoryEntry = typeof AdminUpdateHistoryEntrySchema.static;

export const AdminUpdateHistoryPageSchema = t.Object(
	{
		...PaginationMetaSchema.properties,
		data: t.Array(AdminUpdateHistoryEntrySchema),
	},
	{ $id: "AdminUpdateHistoryPage" },
);

export type AdminUpdateHistoryPage = typeof AdminUpdateHistoryPageSchema.static;

export const AdminUpdateInstallResponseSchema = t.Object(
	{
		started: t.Boolean(),
		target: AdminUpdateTargetSchema,
		version: t.String(),
	},
	{ $id: "AdminUpdateInstallResponse" },
);

export type AdminUpdateInstallResponse = typeof AdminUpdateInstallResponseSchema.static;

/** Acknowledges a cancel request; the install stops at its next checkpoint, so the job may still show for a moment. */
export const AdminUpdateCancelResponseSchema = t.Object(
	{
		target: AdminUpdateTargetSchema,
	},
	{ $id: "AdminUpdateCancelResponse" },
);

export type AdminUpdateCancelResponse = typeof AdminUpdateCancelResponseSchema.static;

/** One component of a combined install: the version it runs now (null when none is recorded) and the version it will run. */
export const AdminUpdateInstallAllComponentSchema = t.Object(
	{
		fromVersion: t.Nullable(t.String()),
		toVersion: t.String(),
	},
	{ $id: "AdminUpdateInstallAllComponent" },
);
export const AdminUpdateInstallAllPlanComponentsSchema = t.Object(
	{
		server: AdminUpdateInstallAllComponentSchema,
		web: AdminUpdateInstallAllComponentSchema,
	},
	{ $id: "AdminUpdateInstallAllPlanComponents" },
);

export type AdminUpdateInstallAllPlanComponents = typeof AdminUpdateInstallAllPlanComponentsSchema.static;

/** The combined plan. Both components are required, so a plan that leaves one out does not validate. */
export const AdminUpdateInstallAllPlanSchema = t.Object(
	{
		components: AdminUpdateInstallAllPlanComponentsSchema,
		/** The API contract version both components speak once the install has finished. */
		apiContractVersion: t.String(),
		/** Streams playing now. `force` lets the restart go ahead anyway. */
		activeStreams: t.Integer({ minimum: 0 }),
		force: t.Boolean(),
	},
	{ $id: "AdminUpdateInstallAllPlan" },
);

export type AdminUpdateInstallAllPlan = typeof AdminUpdateInstallAllPlanSchema.static;

export const AdminUpdateInstallAllPreviewResponseSchema = t.Object(
	{
		...MaintenancePreviewResponseSchema.properties,
		plan: AdminUpdateInstallAllPlanSchema,
	},
	{ $id: "AdminUpdateInstallAllPreviewResponse" },
);

export type AdminUpdateInstallAllPreviewResponse = typeof AdminUpdateInstallAllPreviewResponseSchema.static;
export const AdminUpdateInstallAllResponseVersionsSchema = t.Object(
	{
		server: t.String(),
		web: t.String(),
	},
	{ $id: "AdminUpdateInstallAllResponseVersions" },
);

export type AdminUpdateInstallAllResponseVersions = typeof AdminUpdateInstallAllResponseVersionsSchema.static;

/** Acknowledges a combined install. `versions` names the version each component is installed at. */
export const AdminUpdateInstallAllResponseSchema = t.Object(
	{
		started: t.Boolean(),
		versions: AdminUpdateInstallAllResponseVersionsSchema,
	},
	{ $id: "AdminUpdateInstallAllResponse" },
);

export type AdminUpdateInstallAllResponse = typeof AdminUpdateInstallAllResponseSchema.static;
