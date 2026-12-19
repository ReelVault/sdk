import type { TLiteral, TSchema, TUnion } from "@sinclair/typebox";
import { ActionDecisionSchema } from "./contract/actions";
import { PLUGIN_MANIFEST_API_VERSION_RECORDS } from "./plugin-runtime-limits";
import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

type LiteralTuple<Records extends ReadonlyArray<{ readonly value: string | number }>> = {
	-readonly [Index in keyof Records]: TLiteral<Records[Index]["value"]>;
};

function assertLiteralUnion<Records extends ReadonlyArray<{ readonly value: string | number }>>(
	_schema: TSchema,
	_witness?: Records[number]["value"],
): asserts _schema is TUnion<LiteralTuple<Records>> {
	// Type-level narrowing of a runtime-built union of literal schemas.
}

/** A record tuple's values as a literal union, kept as a tuple in declarations instead of widening to `TLiteral<...>[]`. */
function literalUnionSchema<const Records extends ReadonlyArray<{ readonly value: string | number }>>(
	records: Records,
): TUnion<LiteralTuple<Records>> {
	const schema = t.Union(records.map((record) => t.Literal(record.value)));
	assertLiteralUnion<Records>(schema);
	return schema;
}

/** Storage shape of an administrator's consent decision. A null revoke date means the grant is active. */
export const PluginGrantStoredSchema = t.Object(
	{
		pluginId: t.String({ minLength: 1, maxLength: 128 }),
		capabilities: t.Array(t.String()),
		permissionsHash: t.String(),
		approvedAt: WireTimestamp,
		approvedBy: t.String(),
		legacy: t.Boolean(),
		revokedAt: t.Union([WireTimestamp, t.Null()]),
	},
	{ $id: "PluginGrantStored" },
);

export type PluginGrantStored = typeof PluginGrantStoredSchema.static;

export const PluginGrantStatusSchema = t.Union(
	[t.Literal("granted"), t.Literal("legacy"), t.Literal("consent_required"), t.Literal("outdated"), t.Literal("revoked")],
	{ $id: "PluginGrantStatus" },
);

export type PluginGrantStatus = typeof PluginGrantStatusSchema.static;
export const PluginGrantViewPermissionsItemSchema = t.Object(
	{
		name: t.String(),
		reason: t.String(),
	},
	{ $id: "PluginGrantViewPermissionsItem" },
);

export type PluginGrantViewPermissionsItem = typeof PluginGrantViewPermissionsItemSchema.static;

export const PluginGrantViewActionsSchema = t.Object(
	{
		approve: ActionDecisionSchema,
		revoke: ActionDecisionSchema,
	},
	{ $id: "PluginGrantViewActions" },
);

export type PluginGrantViewActions = typeof PluginGrantViewActionsSchema.static;

/**
 * Consent view: the declarations from the manifest, the hash they produce and
 * the stored grant. `actions` is server-owned; the client only renders it.
 */
export const PluginGrantViewSchema = t.Object(
	{
		pluginId: t.String({ minLength: 1, maxLength: 128 }),
		// Derived from the version records while emitting a literal tuple in declarations.
		apiVersion: literalUnionSchema(PLUGIN_MANIFEST_API_VERSION_RECORDS),
		capabilities: t.Array(t.String()),
		permissions: t.Array(PluginGrantViewPermissionsItemSchema),
		currentHash: t.String(),
		status: PluginGrantStatusSchema,
		grant: t.Union([PluginGrantStoredSchema, t.Null()]),
		actions: PluginGrantViewActionsSchema,
	},
	{ $id: "PluginGrantView" },
);

export type PluginGrantView = typeof PluginGrantViewSchema.static;

// Explicit tuple, not `.map(t.Literal)`: an array union widens to `TUnion<TLiteral<...>[]>` in the
// emitted declarations, which collapses Elysia's derived body types to `never` in consumers.
// The parity test in plugin-grants.test.ts pins these literals to PLUGIN_CAPABILITIES (and the
// apiVersion tuple above to PLUGIN_MANIFEST_API_VERSIONS).
/** The administrator may approve every declared capability or a subset of them. */
export const ApprovePluginGrantBodySchema = t.Object(
	{
		capabilities: t.Optional(
			t.Array(
				t.Union([
					t.Literal("metadataProvider"),
					t.Literal("providerAccess"),
					t.Literal("subtitleProvider"),
					t.Literal("mediaAnalyzer"),
					t.Literal("mediaRead"),
					t.Literal("mediaWrite"),
					t.Literal("metadataRead"),
					t.Literal("metadataWrite"),
					t.Literal("historyRead"),
					t.Literal("artifactsRead"),
					t.Literal("artifactsWrite"),
					t.Literal("ffmpegRun"),
					t.Literal("markers"),
					t.Literal("jobs"),
					t.Literal("eventHandler"),
					t.Literal("realtimeRooms"),
					t.Literal("storage"),
					t.Literal("httpRoute"),
					t.Literal("httpPublicRoute"),
					t.Literal("accessPolicy"),
					t.Literal("notification"),
					t.Literal("notificationChannel"),
					t.Literal("httpFetch"),
					t.Literal("playbackAuthorize"),
					t.Literal("authProvider"),
					t.Literal("searchHooks"),
					t.Literal("discoveryHooks"),
					t.Literal("pluginService"),
					t.Literal("profilePolicy"),
				]),
			),
		),
	},
	{ $id: "ApprovePluginGrantBody" },
);

export type ApprovePluginGrantBody = typeof ApprovePluginGrantBodySchema.static;
