import { t } from "elysia";

/** Shared bound for how far back Next Up may consider saved progress. */
export const MAX_NEXT_UP_AGE_DAYS = 3650;

const MaxAgeDaysSchema = t.Integer({ minimum: 0, maximum: MAX_NEXT_UP_AGE_DAYS });

/** Effective Next Up rules of the active profile. */
export const NextUpRulesSchema = t.Object({
	rejectedSeriesIds: t.Array(t.String()),
	maxAgeDays: t.Nullable(MaxAgeDaysSchema),
	rewatchSeriesIds: t.Array(t.String()),
});

export type NextUpRules = typeof NextUpRulesSchema.static;

export const NextUpMaxAgeBodySchema = t.Object({ maxAgeDays: t.Nullable(MaxAgeDaysSchema) });

export type NextUpMaxAgeBody = typeof NextUpMaxAgeBodySchema.static;

export const NextUpMaxAgeResultSchema = t.Object({ maxAgeDays: t.Nullable(MaxAgeDaysSchema) });

export type NextUpMaxAgeResult = typeof NextUpMaxAgeResultSchema.static;

export const NextUpRejectionSchema = t.Object({ metadataId: t.String(), rejected: t.Boolean() });

export type NextUpRejection = typeof NextUpRejectionSchema.static;

export const NextUpRewatchSchema = t.Object({ metadataId: t.String(), rewatch: t.Boolean() });

export type NextUpRewatch = typeof NextUpRewatchSchema.static;
