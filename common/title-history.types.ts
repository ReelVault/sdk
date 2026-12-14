import { PageResponseSchema } from "./contract/page";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/**
 * A viewing on the title page; `season`/`episode` are null unless episodes are requested.
 * The server's title-history schema (`title-history.schema.ts`) should import this shape instead of its local copy.
 */
export const TitleHistoryEntrySchema = t.Object(
	{
		id: t.String(),
		source: t.Union([t.Literal("history"), t.Literal("event")]),
		watchedAt: WireTimestamp,
		position: t.Nullable(t.Integer({ minimum: 0 })),
		duration: t.Nullable(t.Integer({ minimum: 0 })),
		completed: t.Boolean(),
		season: t.Nullable(t.Integer()),
		episode: t.Nullable(t.Integer()),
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
			firstPlayedAt: t.Nullable(WireTimestamp),
			lastPlayedAt: t.Nullable(WireTimestamp),
		}),
	],
	{ $id: "TitleHistoryResponse" },
);

export type TitleHistoryResponse = typeof TitleHistoryResponseSchema.static;

/** `from`/`to` are inclusive ISO date bounds; episodes are folded into the title unless requested. The server clamps `page`/`limit` to its own caps instead of refusing larger values. */
export const TitleHistoryQuerySchema = t.Object(
	{
		page: t.Optional(t.IntegerString({ minimum: 1 })),
		limit: t.Optional(t.IntegerString({ minimum: 1 })),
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
