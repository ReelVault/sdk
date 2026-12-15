import { ServerCapabilitiesSchema } from "../capabilities";
import { ErrorCodeSchema } from "../errors";
import { t } from "../schema-t";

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
		t.Literal("playlists.manage.own"),
	],
	{ $id: "Permission" },
);

export type Permission = typeof PermissionSchema.static;

/** A refused action carries a stable error code (and its interpolation values) the client can translate. */
export const ActionDecisionSchema = t.Union(
	[
		t.Object({ allowed: t.Literal(true) }),
		t.Object({
			allowed: t.Literal(false),
			code: ErrorCodeSchema,
			params: t.Optional(t.Record(t.String(), t.Union([t.String(), t.Number()]))),
		}),
	],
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
/** `GET /server` core: what a client needs to decide whether it can talk to this server. Frozen; growth is by `include`. */
export const ServerInfoSchema = t.Object(
	{
		version: t.String({ description: "Server release, for example `1.7.0`." }),
		apiContractVersion: t.String({
			description:
				"The current (newest) API contract version the server implements, for example `1.7.0`. The oldest contract it still answers is `apiContractVersion` of `GET /health`.",
		}),
		minWebVersion: t.String({
			description:
				"The oldest API contract version the server still answers through its compat layer, for example `1.6.0` — the same value as `apiContractVersion` of `GET /health`. A client built for an older contract cannot talk to this server.",
		}),
		status: t.String({ description: "Aggregate health: `ok`, `degraded` or `down`." }),
		/** Present only with `include=capabilities`. */
		capabilities: t.Optional(ServerCapabilitiesSchema),
	},
	{ $id: "ServerInfo" },
);

export type ServerInfo = typeof ServerInfoSchema.static;

/** The `include` values `GET /server` accepts; every fragment is off by default. */
export const SERVER_INCLUDES = ["capabilities"] as const;

export type ServerInclude = (typeof SERVER_INCLUDES)[number];

/** The first screen to show: `setup`, `login`, `profiles` or `app`. */
export const SetupNextSchema = t.Union([t.Literal("setup"), t.Literal("login"), t.Literal("profiles"), t.Literal("app")], {
	$id: "SetupNext",
});

export type SetupNext = typeof SetupNextSchema.static;

/** `GET /setup`: first-run state plus where this caller should go next. */
export const SetupStateSchema = t.Object(
	{
		required: t.Boolean(),
		tokenRequired: t.Boolean(),
		next: SetupNextSchema,
		/** The same LAN fields as `SetupStatus`: present only while setup is required and no public URL is configured. */
		lanAddresses: t.Optional(t.Array(t.String())),
		discoveryEnabled: t.Optional(t.Boolean()),
	},
	{ $id: "SetupState" },
);

export type SetupState = typeof SetupStateSchema.static;

/**
 * `GET /me/permissions`: the decisions the server enforces for the active profile.
 * `capabilities` is the same `ServerCapabilities` shape as `GET /capabilities`; the
 * schema stays open so an older client ignores a flag a future server adds, while its
 * static type names only the four current flags.
 */
export const MePermissionsSchema = t.Object(
	{
		permissions: t.Array(PermissionSchema),
		capabilities: ServerCapabilitiesSchema,
		profileSelectionRequired: t.Boolean(),
	},
	{ $id: "MePermissions" },
);

export type MePermissions = typeof MePermissionsSchema.static;

/** `GET /me/navigation`: page ids the active profile may open, hidden ones and plugin pages. */
export const MeNavigationSchema = t.Object(
	{
		admin: t.Array(t.String()),
		user: t.Array(t.String()),
		hidden: t.Array(t.String()),
		pluginPages: t.Array(t.String()),
	},
	{ $id: "MeNavigation" },
);

export type MeNavigation = typeof MeNavigationSchema.static;
