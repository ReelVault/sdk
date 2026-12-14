import { t } from "./schema-t";

export const TimestampSchema = t.Object(
	{
		createdAt: t.Date(),
		updatedAt: t.Date(),
	},
	{ $id: "Timestamp" },
);

export const EntitySchema = <T extends Parameters<typeof t.Composite>[0][number]>(schema: T, id?: string) =>
	t.Composite([schema, TimestampSchema], id === undefined ? undefined : { $id: id });

/** Integer query value bounded to `[minimum, maximum]`; values outside the range are refused, not clamped. */
export const BoundedInteger = (minimum: number, maximum: number, defaultValue: number) =>
	t.Integer({ minimum, maximum, default: defaultValue });

export type Timestamp = typeof TimestampSchema.static;
