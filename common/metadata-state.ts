import { t } from "elysia/type-system";
import { PlaybackStatusSchema } from "./stream";

/**
 * The active profile's state of one title, returned by `GET /metadata` as `state` when `include=state`.
 * `status` and `progressPercent` follow the same rules as the title's watched filter: a series is
 * `watched` only when every episode is.
 */
export const MetadataStateSchema = t.Object(
	{
		inWatchlist: t.Boolean(),
		status: PlaybackStatusSchema,
		progressPercent: t.Nullable(t.Integer({ minimum: 0, maximum: 100 })),
	},
	{ $id: "MetadataState" },
);

export type MetadataState = typeof MetadataStateSchema.static;
