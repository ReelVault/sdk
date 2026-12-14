import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/** Visual weight of the banner; the client only renders the level the server sends. */
export const AnnouncementLevelSchema = t.Union([t.Literal("info"), t.Literal("warning"), t.Literal("critical")], {
	$id: "AnnouncementLevel",
});

export type AnnouncementLevel = typeof AnnouncementLevelSchema.static;

/** The single, active announcement shown in the page header for every user. */
export const AnnouncementSchema = t.Object(
	{
		id: t.String(),
		title: t.String(),
		message: t.String(),
		/** Optional destination for the banner's call to action; relative paths are allowed. */
		link: t.Optional(t.String()),
		level: AnnouncementLevelSchema,
		active: t.Boolean(),
		/** Last change to the announcement, as an ISO 8601 timestamp. */
		updatedAt: WireTimestamp,
	},
	{ $id: "Announcement" },
);

export type Announcement = typeof AnnouncementSchema.static;

/** `POST /admin/announcement` — the server owns `id` and `updatedAt`. */
export const AdminCreateAnnouncementSchema = t.Object(
	{
		title: t.String({ minLength: 1, maxLength: 200 }),
		message: t.String({ minLength: 1, maxLength: 2000 }),
		/** A null link clears the call to action; an omitted one keeps it unchanged on update. */
		link: t.Optional(t.Nullable(t.String({ maxLength: 2048 }))),
		level: AnnouncementLevelSchema,
		active: t.Boolean(),
	},
	{ $id: "AdminCreateAnnouncement", additionalProperties: false },
);

export type AdminCreateAnnouncement = typeof AdminCreateAnnouncementSchema.static;

/** `PUT /admin/announcement` — every field is optional, so an administrator can change only one. */
export const AdminUpdateAnnouncementSchema = t.Partial(AdminCreateAnnouncementSchema, { $id: "AdminUpdateAnnouncement" });

export type AdminUpdateAnnouncement = typeof AdminUpdateAnnouncementSchema.static;
