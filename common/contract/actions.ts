import { t } from "elysia";
import { AnnouncementSchema } from "../announcement";
import { AuthProfileSchema, AuthUserSchema } from "../auth";
import { ServerCapabilitiesSchema } from "../capabilities";
import { ProfilePreferencesSchema } from "../profile-preferences.types";

/** Permissions come from the server; the server still enforces them on every route. */
export const PermissionSchema = t.Union(
	[
		t.Literal("admin.access"),
		t.Literal("library.manage"),
		t.Literal("metadata.edit"),
		t.Literal("metadata.delete"),
		t.Literal("metadata.refresh"),
		t.Literal("media.manage"),
		t.Literal("user.manage"),
		t.Literal("plugin.manage"),
		t.Literal("server.update"),
		t.Literal("settings.manage"),
		t.Literal("audit.read"),
		t.Literal("download.manage"),
		t.Literal("playback.play"),
		t.Literal("watchlist.manage.own"),
	],
	{ $id: "Permission" },
);

export type Permission = typeof PermissionSchema.static;

/** A refused action carries a stable reason the client can translate. */
export const ActionDecisionSchema = t.Object(
	{
		allowed: t.Boolean(),
		reason: t.Optional(t.String()),
	},
	{ $id: "ActionDecision" },
);

export type ActionDecision = typeof ActionDecisionSchema.static;

/** Server-owned policy for one resource; a missing action means it is not offered. */
export const ResourceActionsSchema = t.Object(
	{
		play: t.Optional(ActionDecisionSchema),
		download: t.Optional(ActionDecisionSchema),
		edit: t.Optional(ActionDecisionSchema),
		delete: t.Optional(ActionDecisionSchema),
		refresh: t.Optional(ActionDecisionSchema),
		identify: t.Optional(ActionDecisionSchema),
		manage: t.Optional(ActionDecisionSchema),
		install: t.Optional(ActionDecisionSchema),
		cancel: t.Optional(ActionDecisionSchema),
		rollback: t.Optional(ActionDecisionSchema),
	},
	{ $id: "ResourceActions" },
);

export type ResourceActions = typeof ResourceActionsSchema.static;
export const BootstrapResponseServerSchema = t.Object(
	{
		version: t.String(),
		apiContractVersion: t.String(),
		minWebVersion: t.String(),
		status: t.String(),
		capabilities: ServerCapabilitiesSchema,
	},
	{ $id: "BootstrapResponseServer" },
);

export type BootstrapResponseServer = typeof BootstrapResponseServerSchema.static;

export const BootstrapResponseSetupSchema = t.Object(
	{
		required: t.Boolean(),
		tokenRequired: t.Boolean(),
		next: t.String(),
		/** The same LAN fields as `SetupStatus`: present only while setup is required and no public URL is configured. */
		lanAddresses: t.Optional(t.Array(t.String())),
		discoveryEnabled: t.Optional(t.Boolean()),
	},
	{ $id: "BootstrapResponseSetup" },
);

export type BootstrapResponseSetup = typeof BootstrapResponseSetupSchema.static;

export const BootstrapResponseSessionSchema = t.Object(
	{
		user: AuthUserSchema,
		profile: t.Nullable(AuthProfileSchema),
		permissions: t.Array(PermissionSchema),
		capabilities: t.Record(t.String(), t.Boolean()),
		profileSelectionRequired: t.Boolean(),
	},
	{ $id: "BootstrapResponseSession" },
);

export type BootstrapResponseSession = typeof BootstrapResponseSessionSchema.static;

export const BootstrapResponseNavigationSchema = t.Object(
	{
		admin: t.Array(t.String()),
		user: t.Array(t.String()),
		hidden: t.Array(t.String()),
		pluginPages: t.Array(t.String()),
	},
	{ $id: "BootstrapResponseNavigation" },
);

export type BootstrapResponseNavigation = typeof BootstrapResponseNavigationSchema.static;

export const BootstrapResponsePreferencesSchema = t.Object(
	{ effective: ProfilePreferencesSchema },
	{ $id: "BootstrapResponsePreferences" },
);

export type BootstrapResponsePreferences = typeof BootstrapResponsePreferencesSchema.static;

/** Public bootstrap payload: no authentication needed to learn the server state. */
export const BootstrapResponseSchema = t.Object(
	{
		server: BootstrapResponseServerSchema,
		setup: BootstrapResponseSetupSchema,
		session: t.Nullable(BootstrapResponseSessionSchema),
		navigation: BootstrapResponseNavigationSchema,
		preferences: t.Nullable(BootstrapResponsePreferencesSchema),
		/** The current announcement, null when none is published; older servers omit the field. */
		announcement: t.Optional(t.Nullable(AnnouncementSchema)),
	},
	{ $id: "BootstrapResponse" },
);

export type BootstrapResponse = typeof BootstrapResponseSchema.static;
