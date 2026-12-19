import {
	AdminUpdateInstallAllPlanSchema,
	type IncompatibleRollbackPlugin,
	IncompatibleRollbackPluginSchema,
	type UpdateActionPlan,
	UpdateActionPlanSchema,
} from "./admin-update-plans";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export { type IncompatibleRollbackPlugin, IncompatibleRollbackPluginSchema, type UpdateActionPlan, UpdateActionPlanSchema };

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

/** The pending action's plan: a settings diff, an update install/rollback plan, or a combined install plan. */
export const MaintenancePreviewPlanSchema = t.Union([SettingsChangePlanSchema, UpdateActionPlanSchema, AdminUpdateInstallAllPlanSchema], {
	$id: "MaintenancePreviewPlan",
});
export type MaintenancePreviewPlan = typeof MaintenancePreviewPlanSchema.static;

/** Opaque token plus everything the client needs to explain the pending action. */
export const MaintenancePreviewResponseSchema = t.Object(
	{
		plan: MaintenancePreviewPlanSchema,
		confirmToken: t.String({ minLength: 1 }),
		expiresAt: WireTimestamp,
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
		target: t.Optional(t.Union([t.Literal("server"), t.Literal("web")])),
		percent: t.Optional(t.Integer({ minimum: 0, maximum: 100 })),
		message: t.Optional(t.String()),
		at: WireTimestamp,
		completed: t.Boolean(),
		failed: t.Boolean(),
	},
	{ $id: "MaintenanceStatus" },
);
export type MaintenanceStatus = typeof MaintenanceStatusSchema.static;

/** The core notification webhook routing; the signing secret is never returned. */
export const NotificationWebhookSchema = t.Object(
	{ url: t.String(), types: t.Array(t.String()), hasSecret: t.Boolean() },
	{ $id: "NotificationWebhook" },
);

export type NotificationWebhook = typeof NotificationWebhookSchema.static;

/** `PATCH /admin/notification-webhook`: where to deliver, which notification types, and an optional new signing secret. */
export const UpdateNotificationWebhookBodySchema = t.Object(
	{
		url: t.String({ maxLength: 2048 }),
		types: t.Array(t.String({ maxLength: 100 }), { maxItems: 64 }),
		secret: t.Optional(t.String({ maxLength: 4096 })),
	},
	{ $id: "UpdateNotificationWebhookBody" },
);

export type UpdateNotificationWebhookBody = typeof UpdateNotificationWebhookBodySchema.static;
