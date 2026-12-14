import { t } from "./schema-t";

export const MetadataMergeBodySchema = t.Object(
	{
		sourceIds: t.Array(t.String({ minLength: 1 }), { minItems: 1, maxItems: 20 }),
		dryRun: t.Optional(t.Boolean({ description: "Return what would change without writing anything." })),
	},
	{ $id: "MetadataMergeBody" },
);

export type MetadataMergeBody = typeof MetadataMergeBodySchema.static;

export const MergeConflictKindSchema = t.Union(
	[
		t.Literal("episode_numbering"),
		t.Literal("external_id"),
		t.Literal("provider_link"),
		t.Literal("collection"),
		t.Literal("provider_rating"),
		t.Literal("playlist_item"),
		t.Literal("user_rating"),
	],
	{ $id: "MergeConflictKind" },
);

export type MergeConflictKind = typeof MergeConflictKindSchema.static;

export const MergeConflictSchema = t.Object(
	{
		sourceId: t.String(),
		kind: MergeConflictKindSchema,
		detail: t.String(),
		resolution: t.Union([t.Literal("reject"), t.Literal("target_wins")]),
	},
	{ $id: "MergeConflict" },
);

export type MergeConflict = typeof MergeConflictSchema.static;

export const MergeCountsSchema = t.Object(
	{
		sourcesProcessed: t.Integer(),
		sourcesDeleted: t.Integer(),
		mediaFilesMoved: t.Integer(),
		seasonsTransferred: t.Integer(),
		episodesTransferred: t.Integer(),
		episodesDeduplicated: t.Integer(),
		externalIdsMoved: t.Integer(),
		externalIdsSkipped: t.Integer(),
		providerLinksMoved: t.Integer(),
		providerLinksSkipped: t.Integer(),
		collectionsMoved: t.Integer(),
		collectionsSkipped: t.Integer(),
		providerRatingsMoved: t.Integer(),
		providerRatingsSkipped: t.Integer(),
		playlistItemsMoved: t.Integer(),
		playlistItemsSkipped: t.Integer(),
		userRatingsMoved: t.Integer(),
		userRatingsSkipped: t.Integer(),
		progressMoved: t.Integer(),
		historyMoved: t.Integer(),
	},
	{ $id: "MergeCounts" },
);

export type MergeCounts = typeof MergeCountsSchema.static;

export const MetadataMergePreviewSchema = t.Object(
	{
		dryRun: t.Literal(true),
		targetId: t.String(),
		targetTitle: t.String(),
		sourceIds: t.Array(t.String()),
		summary: t.String(),
		counts: MergeCountsSchema,
		conflicts: t.Array(MergeConflictSchema),
	},
	{ $id: "MetadataMergePreview" },
);

export type MetadataMergePreview = typeof MetadataMergePreviewSchema.static;

export const MetadataMergeResultSchema = t.Object(
	{
		applied: t.Literal(true),
		targetId: t.String(),
		sourceIds: t.Array(t.String()),
		summary: t.String(),
		counts: MergeCountsSchema,
		conflicts: t.Array(MergeConflictSchema),
	},
	{ $id: "MetadataMergeResult" },
);

export type MetadataMergeResult = typeof MetadataMergeResultSchema.static;

export const MetadataSplitBodySchema = t.Object(
	{
		mode: t.Union([t.Literal("library"), t.Literal("folder")]),
		pathPrefix: t.Optional(t.String({ minLength: 1 })),
		dryRun: t.Optional(t.Boolean({ description: "Return what would change without writing anything." })),
	},
	{ $id: "MetadataSplitBody" },
);

export type MetadataSplitBody = typeof MetadataSplitBodySchema.static;

export const SplitGroupSchema = t.Object(
	{
		key: t.String(),
		label: t.String(),
		grouping: t.Union([t.Literal("library"), t.Literal("provider"), t.Literal("folder")]),
		title: t.String(),
		fileIds: t.Array(t.String()),
		providerIds: t.Record(t.String(), t.String()),
		keepsOriginal: t.Boolean(),
	},
	{ $id: "SplitGroup" },
);

export type SplitGroup = typeof SplitGroupSchema.static;

export const SplitConflictSchema = t.Object(
	{
		groupKey: t.String(),
		kind: t.Union([t.Literal("shared_season"), t.Literal("title_suffixed")]),
		detail: t.String(),
		resolution: t.Union([t.Literal("kept_on_original"), t.Literal("suffixed")]),
	},
	{ $id: "SplitConflict" },
);

export type SplitConflict = typeof SplitConflictSchema.static;

export const SplitCountsSchema = t.Object(
	{
		groupsFound: t.Integer(),
		groupsCreated: t.Integer(),
		mediaFilesMoved: t.Integer(),
		mediaFilesKept: t.Integer(),
		seasonsMoved: t.Integer(),
		episodesMoved: t.Integer(),
		moviesCreated: t.Integer(),
		collectionsCopied: t.Integer(),
		providerRatingsCopied: t.Integer(),
		playlistItemsCopied: t.Integer(),
		userRatingsCopied: t.Integer(),
		progressMoved: t.Integer(),
		historyMoved: t.Integer(),
		providerIdsCreated: t.Integer(),
	},
	{ $id: "SplitCounts" },
);

export type SplitCounts = typeof SplitCountsSchema.static;

export const MetadataSplitPreviewSchema = t.Object(
	{
		dryRun: t.Literal(true),
		metadataId: t.String(),
		mode: t.Union([t.Literal("library"), t.Literal("folder")]),
		summary: t.String(),
		counts: SplitCountsSchema,
		groups: t.Array(SplitGroupSchema),
		conflicts: t.Array(SplitConflictSchema),
	},
	{ $id: "MetadataSplitPreview" },
);

export type MetadataSplitPreview = typeof MetadataSplitPreviewSchema.static;

export const MetadataSplitResultSchema = t.Object(
	{
		applied: t.Literal(true),
		metadataId: t.String(),
		mode: t.Union([t.Literal("library"), t.Literal("folder")]),
		summary: t.String(),
		counts: SplitCountsSchema,
		groups: t.Array(SplitGroupSchema),
		newMetadataIds: t.Array(t.String()),
		conflicts: t.Array(SplitConflictSchema),
	},
	{ $id: "MetadataSplitResult" },
);

export type MetadataSplitResult = typeof MetadataSplitResultSchema.static;
