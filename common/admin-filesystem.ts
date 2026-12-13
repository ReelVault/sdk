import { t } from "./schema-t";

export const AdminFilesystemDirectorySchema = t.Object(
	{
		name: t.String(),
		path: t.String(),
	},
	{ $id: "AdminFilesystemDirectory" },
);

export type AdminFilesystemDirectory = typeof AdminFilesystemDirectorySchema.static;

export const AdminFilesystemBrowseSchema = t.Object(
	{
		currentPath: t.String(),
		parentPath: t.Nullable(t.String()),
		directories: t.Array(AdminFilesystemDirectorySchema),
		exists: t.Boolean(),
	},
	{ $id: "AdminFilesystemBrowse" },
);

export type AdminFilesystemBrowse = typeof AdminFilesystemBrowseSchema.static;
