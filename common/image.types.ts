import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/**
 * The image core a card needs: dimensions and size. Where the bytes live on
 * the server is administrator configuration (`ImageConfiguration`), never core.
 */
export const ImageSchema = t.Object(
	{
		id: t.String(),
		contentType: t.String(),
		width: t.Nullable(t.Integer({ minimum: 1 })),
		height: t.Nullable(t.Integer({ minimum: 1 })),
		fileSize: t.Nullable(t.Integer({ minimum: 0 })),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Image" },
);

export type Image = typeof ImageSchema.static;

/** Administrator-only fragment of an image: its stable key, server path and optimization bookkeeping. */
export const ImageConfigurationSchema = t.Object(
	{
		id: t.String(),
		stableKey: t.String(),
		localPath: t.String(),
		optimizationVersion: t.Nullable(t.Integer({ minimum: 0 })),
	},
	{ $id: "ImageConfiguration" },
);

export type ImageConfiguration = typeof ImageConfigurationSchema.static;
