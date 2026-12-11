import { t } from "elysia";
import { PLUGIN_CAPABILITIES } from "../plugin/vocabulary";
import { ActionDecisionSchema } from "./contract/actions";

/** Storage shape of an administrator's consent decision. A null revoke date means the grant is active. */
export const PluginGrantStoredSchema = t.Object(
	{
		pluginId: t.String({ minLength: 1, maxLength: 128 }),
		capabilities: t.Array(t.String()),
		permissionsHash: t.String(),
		approvedAt: t.String({ format: "date-time" }),
		approvedBy: t.String(),
		legacy: t.Boolean(),
		revokedAt: t.Union([t.String({ format: "date-time" }), t.Null()]),
	},
	{ $id: "PluginGrantStored" },
);

export type PluginGrantStored = typeof PluginGrantStoredSchema.static;

export const PluginGrantStatusSchema = t.Union(
	[t.Literal("granted"), t.Literal("legacy"), t.Literal("consent_required"), t.Literal("outdated"), t.Literal("revoked")],
	{ $id: "PluginGrantStatus" },
);

export type PluginGrantStatus = typeof PluginGrantStatusSchema.static;

/**
 * Consent view: the declarations from the manifest, the hash they produce and
 * the stored grant. `actions` is server-owned; the client only renders it.
 */
export const PluginGrantViewSchema = t.Object(
	{
		pluginId: t.String({ minLength: 1, maxLength: 128 }),
		apiVersion: t.Union([t.Literal(1), t.Literal(2)]),
		capabilities: t.Array(t.String()),
		permissions: t.Array(
			t.Object({
				name: t.String(),
				reason: t.String(),
			}),
		),
		currentHash: t.String(),
		status: PluginGrantStatusSchema,
		grant: t.Union([PluginGrantStoredSchema, t.Null()]),
		actions: t.Object({
			approve: ActionDecisionSchema,
			revoke: ActionDecisionSchema,
		}),
	},
	{ $id: "PluginGrantView" },
);

export type PluginGrantView = typeof PluginGrantViewSchema.static;

/** The administrator may approve every declared capability or a subset of them. */
export const ApprovePluginGrantBodySchema = t.Object(
	{
		capabilities: t.Optional(t.Array(t.Union(PLUGIN_CAPABILITIES.map((name) => t.Literal(name))))),
	},
	{ $id: "ApprovePluginGrantBody" },
);

export type ApprovePluginGrantBody = typeof ApprovePluginGrantBodySchema.static;
