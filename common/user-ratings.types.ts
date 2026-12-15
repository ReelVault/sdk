import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

/** The profile's rating: 0 (disliked), 1 (liked) or 2 (loved). */
export const UserRatingSchema = EntitySchema(
	t.Object({
		id: t.String(),
		profileId: t.String(),
		metadataId: t.String(),
		rating: t.Integer({ minimum: 0, maximum: 2 }),
	}),
	"UserRating",
);

export type UserRating = typeof UserRatingSchema.static;

/** The `include` values `GET /me/ratings` accepts; `metadata` adds each rating's title card. */
export const USER_RATING_INCLUDES = ["metadata"] as const;

export type UserRatingInclude = (typeof USER_RATING_INCLUDES)[number];

/** POST /me/ratings body: the title and the profile's rating (0 = disliked, 1 = liked, 2 = loved). */
export const CreateUserRatingSchema = t.Object(
	{
		metadataId: t.String(),
		rating: t.Numeric({ minimum: 0, maximum: 2 }),
	},
	{ $id: "CreateUserRating" },
);

export type CreateUserRatingRequest = typeof CreateUserRatingSchema.static;

/** PUT /me/ratings/:metadataId body: the profile's rating (0 = disliked, 1 = liked, 2 = loved). */
export const UpdateUserRatingSchema = t.Object(
	{
		rating: t.Numeric({ minimum: 0, maximum: 2 }),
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
