import { t } from "./schema-t";

/** An RFC 3339 timestamp string, as sent on the wire — response schemas use this, never `t.Date()`. */
export const WireTimestamp = t.String({ format: "date-time" });

export const TimestampSchema = t.Object(
	{
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Timestamp" },
);

export const EntitySchema = <T extends Parameters<typeof t.Composite>[0][number]>(schema: T, id?: string) =>
	t.Composite([schema, TimestampSchema], id === undefined ? undefined : { $id: id });

/** Integer query value bounded to `[minimum, maximum]`; values outside the range are refused, not clamped. */
export const BoundedInteger = (minimum: number, maximum: number, defaultValue: number) =>
	t.IntegerString({ minimum, maximum, default: defaultValue });

export type Timestamp = typeof TimestampSchema.static;
