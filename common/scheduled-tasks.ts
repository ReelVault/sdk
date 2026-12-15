import type { Static } from "@sinclair/typebox";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const TaskTriggerTypeSchema = t.Union([t.Literal("startup"), t.Literal("daily"), t.Literal("weekly"), t.Literal("interval")], {
	$id: "TaskTriggerType",
});

export type TaskTriggerType = Static<typeof TaskTriggerTypeSchema>;

export const TaskTriggerSchema = t.Object(
	{
		/** Server-owned trigger id; plugins and clients may omit it on input and the server assigns one. */
		id: t.Optional(t.String()),
		type: TaskTriggerTypeSchema,
		timeOfDay: t.Optional(t.String()),
		dayOfWeek: t.Optional(t.Integer({ minimum: 0, maximum: 6 })),
		intervalMinutes: t.Optional(t.Integer({ minimum: 1 })),
		maxRuntimeMinutes: t.Optional(t.Integer({ minimum: 1 })),
	},
	{ $id: "TaskTrigger" },
);

export type TaskTrigger = Static<typeof TaskTriggerSchema>;

export const ScheduledTaskCategorySchema = t.Union([t.Literal("library"), t.Literal("application"), t.Literal("plugins")], {
	$id: "ScheduledTaskCategory",
});

export type ScheduledTaskCategory = Static<typeof ScheduledTaskCategorySchema>;

export const TaskLastExecutionSchema = t.Object(
	{
		startedAt: WireTimestamp,
		completedAt: t.Optional(WireTimestamp),
		durationMs: t.Optional(t.Integer({ minimum: 0 })),
		status: t.Union([t.Literal("completed"), t.Literal("failed"), t.Literal("cancelled")]),
		error: t.Optional(t.String()),
	},
	{ $id: "TaskLastExecution" },
);

export type TaskLastExecution = Static<typeof TaskLastExecutionSchema>;
