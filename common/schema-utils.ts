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

/** Integer query value clamped to `[minimum, maximum]` after validation; fractions are refused, not clamped. */
export const ClampedInteger = (minimum: number, maximum: number, defaultValue: number) =>
	t
		.Transform(t.Integer({ default: defaultValue }))
		.Decode((value) => Math.min(maximum, Math.max(minimum, value)))
		.Encode((value) => value);

export type Timestamp = typeof TimestampSchema.static;
