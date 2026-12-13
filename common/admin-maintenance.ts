import { t } from "elysia/type-system";

export const MaintenanceActionSchema = t.Union(
	[
		t.Literal("settings-import"),
		t.Literal("settings-reset"),
		t.Literal("database-restore"),
		t.Literal("update-install"),
		t.Literal("update-rollback"),
		t.Literal("update-install-all"),
	],
	{ $id: "MaintenanceAction" },
);
export type MaintenanceAction = typeof MaintenanceActionSchema.static;

/** One row of a settings preview; values are redacted by the server. */
export const SettingsChangePlanItemSchema = t.Object(
	{
		key: t.String(),
		group: t.String(),
		before: t.Any(),
		after: t.Any(),
		status: t.Union([t.Literal("unchanged"), t.Literal("changed"), t.Literal("reset"), t.Literal("invalid"), t.Literal("secret-redacted")]),
		restartRequired: t.Optional(t.Boolean()),
		sideEffects: t.Optional(t.Array(t.String())),
		reason: t.Optional(t.String()),
	},
	{ $id: "SettingsChangePlanItem" },
);
export type SettingsChangePlanItem = typeof SettingsChangePlanItemSchema.static;

export const SettingsChangePlanSchema = t.Object(
	{
		kind: t.Union([t.Literal("import"), t.Literal("reset")]),
		items: t.Array(SettingsChangePlanItemSchema),
		changed: t.Integer({ minimum: 0 }),
		invalid: t.Integer({ minimum: 0 }),
		restartRequired: t.Boolean(),
	},
	{ $id: "SettingsChangePlan" },
);
export type SettingsChangePlan = typeof SettingsChangePlanSchema.static;

/** Opaque token plus everything the client needs to explain the pending action. */
export const MaintenancePreviewResponseSchema = t.Object(
	{
		plan: t.Any(),
		confirmToken: t.String({ minLength: 1 }),
		expiresAt: t.String({ format: "date-time" }),
		operationId: t.String(),
	},
	{ $id: "MaintenancePreviewResponse" },
);
export type MaintenancePreviewResponse = typeof MaintenancePreviewResponseSchema.static;

export const MaintenanceConfirmBodySchema = t.Object(
	{
		confirmToken: t.String({ minLength: 1 }),
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "MaintenanceConfirmBody" },
);
export type MaintenanceConfirmBody = typeof MaintenanceConfirmBodySchema.static;

export const MaintenanceStatusSchema = t.Object(
	{
		operationId: t.String(),
		action: MaintenanceActionSchema,
		stage: t.String(),
		percent: t.Optional(t.Integer({ minimum: 0, maximum: 100 })),
		message: t.Optional(t.String()),
		at: t.String({ format: "date-time" }),
		completed: t.Boolean(),
		failed: t.Boolean(),
	},
	{ $id: "MaintenanceStatus" },
);
export type MaintenanceStatus = typeof MaintenanceStatusSchema.static;
