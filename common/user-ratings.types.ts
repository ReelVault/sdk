import { t } from "elysia";
import { EntitySchema } from "./schema-utils";

/** Precise user score: 0–10; null means no numeric score is stored. */
export const RatingValueSchema = t.Number({ minimum: 0, maximum: 10 });

export type RatingValue = typeof RatingValueSchema.static;

/** `rating` stays the legacy 0–2 like/dislike bucket; `ratingValue` is the 0–10 score. */
export const UserRatingSchema = EntitySchema(
	t.Object({
		id: t.String(),
		profileId: t.String(),
		metadataId: t.String(),
		rating: t.Integer({ minimum: 0, maximum: 2 }),
		/** Absent on servers that predate the fine-grained score. */
		ratingValue: t.Optional(t.Nullable(RatingValueSchema)),
	}),
);

export type UserRating = typeof UserRatingSchema.static;

/**
 * POST /me/ratings accepts the bucket, the precise score, or both. The server
 * derives a missing bucket from `ratingValue` and rejects inconsistent pairs.
 */
export const CreateUserRatingSchema = t.Object(
	{
		metadataId: t.String(),
		rating: t.Optional(t.Numeric({ minimum: 0, maximum: 2 })),
		ratingValue: t.Optional(t.Nullable(t.Numeric({ minimum: 0, maximum: 10 }))),
	},
	{ $id: "CreateUserRating" },
);

export type CreateUserRatingRequest = typeof CreateUserRatingSchema.static;

/** PUT /me/ratings/:metadataId takes the same fields without the path id. */
export const UpdateUserRatingSchema = t.Object(
	{
		rating: t.Optional(t.Numeric({ minimum: 0, maximum: 2 })),
		ratingValue: t.Optional(t.Nullable(t.Numeric({ minimum: 0, maximum: 10 }))),
	},
	{ $id: "UpdateUserRating" },
);

export type UpdateUserRatingRequest = typeof UpdateUserRatingSchema.static;

export const UserRatingFiltersSchema = t.Object(
	{
		profileId: t.Optional(t.String()),
		metadataId: t.Optional(t.String()),
		rating: t.Optional(t.Numeric()),
	},
	{ $id: "UserRatingFilters" },
);

export type UserRatingFilters = typeof UserRatingFiltersSchema.static;

export const UserRatingSortingSchema = t.Object(
	{
		sortBy: t.Optional(t.Union([t.Literal("rating"), t.Literal("createdAt"), t.Literal("updatedAt")])),
	},
	{ $id: "UserRatingSorting" },
);

export type UserRatingSorting = typeof UserRatingSortingSchema.static;
