import { t } from "./schema-t";

/** One installed plugin whose manifest floor is newer than the version a rollback would restore. */
export const IncompatibleRollbackPluginSchema = t.Object(
	{
		id: t.String(),
		minServerVersion: t.String(),
	},
	{ $id: "IncompatibleRollbackPlugin" },
);
export type IncompatibleRollbackPlugin = typeof IncompatibleRollbackPluginSchema.static;

/**
 * What an update install or rollback preview asks the admin to confirm.
 * Rollback plans add the linked backup and the compatibility facts; those
 * fields stay optional because install plans omit them.
 */
export const UpdateActionPlanSchema = t.Object(
	{
		action: t.Union([t.Literal("update-install"), t.Literal("update-rollback")]),
		target: t.Union([t.Literal("server"), t.Literal("web")]),
		installType: t.Union([t.Literal("archive"), t.Literal("docker"), t.Literal("dev")]),
		fromVersion: t.Nullable(t.String()),
		targetVersion: t.String(),
		assetName: t.Nullable(t.String()),
		assetSize: t.Nullable(t.Integer({ minimum: 0 })),
		checksum: t.Nullable(t.String()),
		force: t.Boolean(),
		activeStreams: t.Integer({ minimum: 0 }),
		/** Rollback only: pre-update database backup linked to the rollback point. */
		backupFileName: t.Optional(t.Nullable(t.String())),
		/** Rollback only: API contract recorded with the previous version. */
		previousApiContractVersion: t.Optional(t.Nullable(t.String())),
		/** Rollback only: latest database migration tag recorded with the previous version. */
		previousSchemaVersion: t.Optional(t.Nullable(t.String())),
		/** Rollback only: plugins whose `minServerVersion` exceeds the restored server version. */
		incompatiblePlugins: t.Optional(t.Array(IncompatibleRollbackPluginSchema)),
	},
	{ $id: "UpdateActionPlan" },
);
export type UpdateActionPlan = typeof UpdateActionPlanSchema.static;

/** One component of a combined install: the version it runs now (null when none is recorded) and the version it will run. */
export const AdminUpdateInstallAllComponentSchema = t.Object(
	{
		fromVersion: t.Nullable(t.String()),
		toVersion: t.String(),
	},
	{ $id: "AdminUpdateInstallAllComponent" },
);
export type AdminUpdateInstallAllComponent = typeof AdminUpdateInstallAllComponentSchema.static;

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
