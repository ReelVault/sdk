import type { Static, TLiteral, TSchema, TUnion } from "@sinclair/typebox";

import { t } from "../schema-t";
import { WireTimestamp } from "../schema-utils";
import { METADATA_RESOLUTION_VALUES } from "./filter-values";

/**
 * The target id-list model for query filters: one non-empty id, or up to 50
 * ids as repeated keys (a comma-separated value is a single string to this
 * schema; consuming servers split it). Every id is any non-empty string —
 * no character or length limits — so an id the transport can carry is never
 * refused here. The admin list queries filter with it (`workerId`,
 * `actorUserId`, `fileId`, `profileId`); routes that need tighter wire
 * bounds use `IdQuerySchema` instead.
 */
export const IdListSchema = t.Union([t.String({ minLength: 1 }), t.Array(t.String({ minLength: 1 }), { maxItems: 50 })], { $id: "IdList" });

export type IdList = typeof IdListSchema.static;

const ID_PATTERN = "[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}";
const ID_LIST_PATTERN = `^${ID_PATTERN}(,${ID_PATTERN}){0,49}$`;

/**
 * Bounded id list for query strings: at most 50 ids, each at most 128 characters,
 * as repeated keys (array) or one comma-separated value. Unlike `IdListSchema`,
 * both forms are bounded so an unbounded query cannot reach SQL.
 */
export const IdQuerySchema = t.Union(
	[
		t.String({ minLength: 1, maxLength: 6449, pattern: ID_LIST_PATTERN }),
		t.Array(t.String({ minLength: 1, maxLength: 128, pattern: `^${ID_PATTERN}$` }), { maxItems: 50 }),
	],
	{ $id: "IdQuery" },
);

export type IdQuery = typeof IdQuerySchema.static;

/** Query strings carry booleans as literals, so `false` cannot be lost as a missing value. */
export const BooleanFilterSchema = t.Union([t.Boolean(), t.Literal("true"), t.Literal("false")], { $id: "BooleanFilter" });

export type BooleanFilter = typeof BooleanFilterSchema.static;

/** ISO 8601 bounds; either side may be open and the server rejects `from > to`. */
export const DateRangeSchema = t.Object(
	{
		from: t.Optional(WireTimestamp),
		to: t.Optional(WireTimestamp),
	},
	{ $id: "DateRange" },
);

export type DateRange = typeof DateRangeSchema.static;

/** Inclusive numeric bounds; either side may be open and the server rejects `min > max`. */
export const NumberRangeSchema = t.Object(
	{
		min: t.Optional(t.Number()),
		max: t.Optional(t.Number()),
	},
	{ $id: "NumberRange" },
);

export type NumberRange = typeof NumberRangeSchema.static;

const NAME_PATTERN = "[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}";
const NAME_LIST_PATTERN = `^${NAME_PATTERN}(,${NAME_PATTERN}){0,9}$`;

/**
 * Names used by `facets` and `include`: at most 10 entries, each at most 64
 * characters. The comma-separated form is bounded by the same pattern, so
 * `a,b,c` and `["a", "b", "c"]` have identical limits.
 */
export const NameListSchema = t.Union(
	[
		t.String({ minLength: 1, maxLength: 649, pattern: NAME_LIST_PATTERN }),
		t.Array(t.String({ minLength: 1, maxLength: 64, pattern: `^${NAME_PATTERN}$` }), { maxItems: 10 }),
	],
	{ $id: "NameList" },
);

export type NameList = typeof NameListSchema.static;

/** Multi-value filters combine their values with `any` (default) or `all`. */
export const ModeSchema = t.Union([t.Literal("any"), t.Literal("all")], { $id: "Mode" });

export type Mode = typeof ModeSchema.static;

export const ModeQuerySchema = t.Object(
	{
		mode: t.Optional(ModeSchema),
	},
	{ $id: "ModeQuery" },
);

export type ModeQuery = typeof ModeQuerySchema.static;

type EnumValues = readonly [string, ...string[]];

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertEnumList<Values extends EnumValues>(
	_schema: TSchema,
	_witness?: Values[number],
): asserts _schema is TSchema & { static: Values[number] | Array<Values[number]> } {
	// Type-level narrowing of a runtime-built union of literal/list schemas.
}

// Mapped tuple, not `TLiteral<...>[]`: an array union widens to `TUnion<TLiteral<...>[]>` in the
// emitted declarations, which collapses Elysia's derived query types to `never` in consumers.
type EnumLiteralTuple<Values extends EnumValues> = {
	-readonly [Index in keyof Values]: Values[Index] extends string ? TLiteral<Values[Index]> : never;
};

function assertEnumFilter<Values extends EnumValues>(
	_schema: TSchema,
	_witness?: Values[number],
): asserts _schema is TUnion<EnumLiteralTuple<Values>> {
	// Type-level narrowing of a runtime-built union of literal schemas.
}

/** A single enum value. The static type is the literal union of `values`. */
export function EnumFilterSchema<const Values extends EnumValues>(values: Values): TUnion<EnumLiteralTuple<Values>> {
	const literals = values.map((value) => t.Literal(value)) as Array<TLiteral<Values[number]>>;
	const schema = t.Union(literals);

	assertEnumFilter<Values>(schema);
	return schema;
}

export type EnumFilter<Values extends EnumValues> = Values[number];

/** Repeated enum keys or a comma-separated enum list, with at most 10 values. */
export function EnumListSchema<const Values extends EnumValues>(values: Values) {
	const alternatives = values.map((value) => escapeRegExp(value)).join("|");
	const pattern = `^(?:${alternatives})(?:,(?:${alternatives})){0,9}$`;
	const longest = Math.max(...values.map((value) => value.length));
	const schema = t.Union([
		t.String({ minLength: 1, maxLength: 10 * longest + 9, pattern }),
		t.Array(EnumFilterSchema(values), { maxItems: 10 }),
	]);

	assertEnumList<Values>(schema);
	return schema;
}

export type EnumList<Values extends EnumValues> = Values[number] | Array<Values[number]>;

type CapitalizeLiteral<Field extends string> = Field extends `${infer Head}${infer Tail}` ? `${Uppercase<Head>}${Tail}` : Field;

export type ExcludeKey<Field extends string> = `exclude${CapitalizeLiteral<Field>}Ids`;

export type ExcludeQuery<Fields extends readonly string[]> = Fields[number] extends never
	? Record<string, never>
	: {
			[Field in Fields[number] as ExcludeKey<Field>]?: IdQuery | undefined;
		};

/** The dynamic property names are reclaimed at this single boundary. */
function assertExcludeQuery<Fields extends readonly string[]>(
	_schema: TSchema,
	_witness?: ExcludeQuery<Fields>,
): asserts _schema is TSchema & { static: ExcludeQuery<Fields> } {
	// Type-level narrowing of a runtime-built object with generated keys.
}

/** `exclude<Field>Ids` filters, each bounded by `IdQuerySchema`. */
export function ExcludeQuerySchema<const Fields extends readonly string[]>(...fields: Fields) {
	const properties = Object.fromEntries(
		fields.map((field) => [`exclude${field.charAt(0).toUpperCase()}${field.slice(1)}Ids`, t.Optional(IdQuerySchema)]),
	);
	const schema = t.Object(properties);

	assertExcludeQuery<Fields>(schema);
	return schema;
}

export const ExcludeIdsQuerySchema = t.Object(
	{
		excludeIds: t.Optional(IdQuerySchema),
	},
	{ $id: "ExcludeIdsQuery" },
);

export type ExcludeIdsQuery = typeof ExcludeIdsQuerySchema.static;

/**
 * Projected field paths; 2048 characters is the documented 1.4.0 ceiling.
 *
 * The mask lives here, in the query contract, not in the response model: the
 * unprojected response schema keeps its core properties required and its
 * `include` properties optional, so the response grows only through
 * `include` and shrinks only through `fields`. Typed clients narrow the
 * return type with `SelectFields` instead of reading a partialled schema.
 */
export const FieldsQuerySchema = t.Object(
	{
		fields: t.Optional(
			t.String({
				minLength: 1,
				maxLength: 2048,
				description:
					"Comma-separated field paths (dot paths for nested properties) selecting which properties are returned. Omit it for the full core row plus every fragment named by `include`; when present, only the named paths of the core row and of the requested `include` fragments are returned, and a fragment that was not requested with `include` is never added by `fields`.",
				examples: ["id,title", "id,title,images.imageType"],
			}),
		),
	},
	{ $id: "FieldsQuery" },
);

export type FieldsQueryContract = Static<typeof FieldsQuerySchema>;

/**
 * Resolution buckets of the catalog facet. A selected bucket is sent back as a
 * `resolution` filter, so the filter and the facet share these values.
 */
export { METADATA_RESOLUTION_VALUES } from "./filter-values";

/** One selectable resolution bucket of the metadata catalog facet. */
export type MetadataResolutionFilter = (typeof METADATA_RESOLUTION_VALUES)[number];

/** Runtime counterpart of `MetadataResolutionFilter`. */
export const MetadataResolutionFilterSchema = EnumFilterSchema(METADATA_RESOLUTION_VALUES);

/**
 * Canonical facet names of the metadata catalog. The first six are the
 * defaults of `GET /v1/metadata/facets`; resolution buckets use the
 * `METADATA_RESOLUTION_VALUES` values and the language buckets use codes.
 */
export const FACET_NAMES = [
	"genre",
	"decade",
	"library",
	"watched",
	"rating",
	"hasPoster",
	"year",
	"type",
	"status",
	"resolution",
	"subtitleLanguage",
	"audioLanguage",
] as const;

/** One facet the catalog can count. */
export type FacetName = (typeof FACET_NAMES)[number];

/** Runtime counterpart of `FacetName`. */
export const FacetNameSchema = EnumFilterSchema(FACET_NAMES);

/** Repeated or comma-separated facet names, checked against `FACET_NAMES`. */
export const FacetNameListSchema = EnumListSchema(FACET_NAMES);

/** Facets to return counts for, at most 10; each facet excludes its own filter. */
export const FacetQuerySchema = t.Object(
	{
		facets: t.Optional(NameListSchema),
	},
	{ $id: "FacetQuery" },
);

export type FacetQueryValue = typeof FacetQuerySchema.static;

/**
 * Facets requested by a caller. `F` narrows the accepted names for resources
 * that check them; the default stays open so shared list queries and older
 * callers keep working.
 */
export interface FacetQuery<F extends string = string> {
	facets?: F | F[] | undefined;
}

/** Facet counts for the metadata catalog, restricted to its known names. */
export const MetadataFacetQuerySchema = t.Object(
	{
		facets: t.Optional(FacetNameListSchema),
	},
	{ $id: "MetadataFacetQuery" },
);

export type MetadataFacetQuery = typeof MetadataFacetQuerySchema.static;

/** Free-text search; every resource declares the columns its `q` searches. */
export const SearchQuerySchema = t.Object(
	{
		q: t.Optional(t.String({ maxLength: 200 })),
	},
	{ $id: "SearchQuery" },
);

export type SearchQuery = typeof SearchQuerySchema.static;

/** Computed blocks (`state`, `actions`) and heavy relations, at most 10. */
export const IncludeQuerySchema = t.Object(
	{
		include: t.Optional(NameListSchema),
	},
	{ $id: "IncludeQuery" },
);

export type IncludeQuery = typeof IncludeQuerySchema.static;
