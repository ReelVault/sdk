import { t } from "elysia/type-system";
import { PageResponseSchema } from "./contract/page";

/** A viewing shown on the title page; episode numbers are present only when requested. */
export const TitleHistoryEntrySchema = t.Object(
	{
		id: t.String(),
		source: t.Union([t.Literal("history"), t.Literal("event")]),
		watchedAt: t.String({ format: "date-time" }),
		position: t.Nullable(t.Integer({ minimum: 0 })),
		duration: t.Nullable(t.Integer({ minimum: 0 })),
		completed: t.Optional(t.Boolean()),
		season: t.Optional(t.Nullable(t.Integer())),
		episode: t.Optional(t.Nullable(t.Integer())),
		mediaFileId: t.Optional(t.String()),
		episodeId: t.Optional(t.String()),
		/** Alias some server versions use for `completed`. */
		isFullWatch: t.Optional(t.Boolean()),
	},
	{ $id: "TitleHistoryEntry" },
);

export type TitleHistoryEntry = typeof TitleHistoryEntrySchema.static;

/** One bounded page of viewings with the title's play counters. */
export const TitleHistoryResponseSchema = t.Composite(
	[
		PageResponseSchema(TitleHistoryEntrySchema),
		t.Object({
			playCount: t.Integer({ minimum: 0 }),
			firstPlayedAt: t.Nullable(t.String({ format: "date-time" })),
			lastPlayedAt: t.Nullable(t.String({ format: "date-time" })),
		}),
	],
	{ $id: "TitleHistoryResponse" },
);

export type TitleHistoryResponse = typeof TitleHistoryResponseSchema.static;

/** `from`/`to` are inclusive ISO date bounds; episodes are folded into the title unless requested. */
export const TitleHistoryQuerySchema = t.Object(
	{
		page: t.Optional(t.Integer({ minimum: 1, maximum: 100_000 })),
		limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
		from: t.Optional(t.String({ maxLength: 64 })),
		to: t.Optional(t.String({ maxLength: 64 })),
		includeEpisodes: t.Optional(t.Boolean()),
	},
	{ $id: "TitleHistoryQuery" },
);

export type TitleHistoryQuery = typeof TitleHistoryQuerySchema.static;

/** Fields accepted when a viewing is recorded manually; omitted ids mean the title's default file. */
export const AddTitleHistoryEntrySchema = t.Object(
	{
		mediaFileId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
		episodeId: t.Optional(t.String({ minLength: 1, maxLength: 128 })),
		watchedAt: t.Optional(t.String({ minLength: 4, maxLength: 64 })),
	},
	{ $id: "AddTitleHistoryEntry" },
);

export type AddTitleHistoryEntry = typeof AddTitleHistoryEntrySchema.static;
