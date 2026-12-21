import { SortQuerySchema } from "@sdk/common/contract/sorting";

import type { FieldsQuery } from "./contract/fields";
import type { CursorPaginationQuery } from "./contract/pagination";
import { ImageSchema } from "./image.types";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const PersonSchema = EntitySchema(
	t.Object({
		id: t.String(),
		stableKey: t.String(),
		imageId: t.Nullable(t.String()),
		name: t.String(),
		biography: t.Nullable(t.String()),
		gender: t.Nullable(t.Union([t.Literal("male"), t.Literal("female"), t.Literal("other")])),
		birthday: t.Nullable(t.String()),
		knownCredits: t.Nullable(t.Integer({ minimum: 0 })),
		popularity: t.Number({ minimum: 0 }),
	}),
	"Person",
);

export type Person = typeof PersonSchema.static;

export const PersonGenderSchema = PersonSchema.properties.gender;

export const PersonWithRelationsSchema = t.Composite(
	[
		PersonSchema,
		t.Object({
			image: t.Nullable(ImageSchema),
		}),
	],
	{ $id: "PersonWithRelations" },
);

export type PersonWithRelations = typeof PersonWithRelationsSchema.static;

/** The `include` values `GET /people` and `GET /people/:id` accept; every fragment is off by default. */
export const PERSON_INCLUDES = ["image"] as const;

export type PersonInclude = (typeof PERSON_INCLUDES)[number];

/** Query of `GET /people/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type PersonByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: PersonInclude[] | undefined };

/**
 * `GET /people/:id` response: the frozen core row always, and the image
 * only when `include=image` was requested.
 */
export const PersonByIdResponseSchema = t.Composite(
	[
		PersonSchema,
		t.Object({
			image: t.Optional(PersonWithRelationsSchema.properties.image),
		}),
	],
	{ $id: "PersonByIdResponse" },
);

export type PersonByIdResponse = typeof PersonByIdResponseSchema.static;

/** Query of `GET /people`: cursor-capable paging, `fields` projection, filters, sorting and the opt-in `include` fragments. */
export type PersonListQuery<F extends string = string> = CursorPaginationQuery &
	FieldsQuery<F> &
	PersonFilters &
	PersonSorting & { include?: PersonInclude[] | undefined };

export const CreatePersonSchema = t.Object(
	{
		name: t.String({ minLength: 1 }),
		originalName: t.Optional(t.String()),
		biography: t.Optional(t.String()),
		birthday: t.Optional(t.String()),
		deathday: t.Optional(t.String()),
		gender: t.Optional(PersonGenderSchema),
		placeOfBirth: t.Optional(t.String()),
		popularity: t.Optional(t.Numeric({ minimum: 0 })),
		knownForDepartment: t.Optional(t.String()),
	},
	{ $id: "CreatePerson" },
);

export type CreatePerson = typeof CreatePersonSchema.static;

export const UpdatePersonSchema = t.Partial(CreatePersonSchema, { $id: "UpdatePerson" });

export type UpdatePerson = typeof UpdatePersonSchema.static;

export const PersonFiltersSchema = t.Object(
	{
		name: t.Optional(t.String()),
	},
	{ $id: "PersonFilters" },
);

export type PersonFilters = typeof PersonFiltersSchema.static;

export const PersonSortingSchema = t.Composite(
	[
		SortQuerySchema,
		t.Object({
			sortBy: t.Optional(t.Union([t.Literal("name"), t.Literal("createdAt"), t.Literal("updatedAt")])),
		}),
	],
	{ $id: "PersonSorting" },
);

export type PersonSorting = typeof PersonSortingSchema.static;
