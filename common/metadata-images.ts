import { t } from "./schema-t";

export const MetadataImageTypeSchema = t.Union([t.Literal("poster"), t.Literal("backdrop"), t.Literal("logo")], {
	$id: "MetadataImageType",
});

export type MetadataImageType = typeof MetadataImageTypeSchema.static;

export const MetadataImageOptionSchema = t.Object(
	{
		providerId: t.String(),
		providerName: t.String(),
		externalId: t.String(),
		type: MetadataImageTypeSchema,
		url: t.String({ format: "uri" }),
		width: t.Optional(t.Union([t.Integer({ minimum: 1 }), t.Undefined()])),
		height: t.Optional(t.Union([t.Integer({ minimum: 1 }), t.Undefined()])),
		language: t.Optional(t.Union([t.String(), t.Undefined()])),
		score: t.Optional(t.Union([t.Number(), t.Undefined()])),
	},
	{ $id: "MetadataImageOption" },
);

export type MetadataImageOption = typeof MetadataImageOptionSchema.static;

export const SelectMetadataImageSchema = t.Object(
	{
		providerId: t.String({ minLength: 1 }),
		type: MetadataImageTypeSchema,
		url: t.String({ format: "uri" }),
	},
	{ $id: "SelectMetadataImage" },
);

export type SelectMetadataImage = typeof SelectMetadataImageSchema.static;

/** JSON body of `PUT /metadata/:id/images/:kind`: the kind is in the path, so only the provider and url remain. */
export const SelectMetadataImageCandidateSchema = t.Omit(SelectMetadataImageSchema, ["type"], {
	$id: "SelectMetadataImageCandidate",
});

export type SelectMetadataImageCandidate = typeof SelectMetadataImageCandidateSchema.static;

/** Image kinds a title can hold; `imageTypes` keeps only these in the `images` relation. */
export const METADATA_IMAGE_TYPES = ["poster", "backdrop", "logo", "thumbnail"] as const;

export type MetadataImageKind = (typeof METADATA_IMAGE_TYPES)[number];

export function isMetadataImageKind(value: string): value is MetadataImageKind {
	return (METADATA_IMAGE_TYPES as readonly string[]).includes(value);
}

/**
 * `imageTypes` narrows the `images` relation to the listed kinds (comma-separated), so a poster grid does not
 * load every backdrop and logo of each title. Without it a title carries all of its images.
 */
export const MetadataImageTypesQuerySchema = t.Object(
	{
		imageTypes: t.Optional(
			t.String({ maxLength: 64, description: "Comma-separated image kinds to keep in `images`: poster, backdrop, logo, thumbnail." }),
		),
	},
	{ $id: "MetadataImageTypesQuery" },
);

export type MetadataImageTypesQuery = typeof MetadataImageTypesQuerySchema.static;
