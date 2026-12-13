import { t } from "./schema-t";

/**
 * One sign-in flow advertised by a plugin provider on the HTTP surface. Ids are
 * unique within a provider. Named "descriptor" so it cannot be confused with
 * the plugin host's `PluginLoginMethod` string union in `@reelvault/sdk/plugin`.
 */
export const PluginLoginMethodDescriptorSchema = t.Object(
	{
		id: t.String(),
		displayName: t.String(),
		type: t.Union([t.Literal("password"), t.Literal("redirect"), t.Literal("device")]),
	},
	{ $id: "PluginLoginMethodDescriptor" },
);

export type PluginLoginMethodDescriptor = typeof PluginLoginMethodDescriptorSchema.static;

/**
 * A sign-in provider contributed by an enabled plugin, for the public login page.
 * Public flow descriptor only: plugin config, credentials and mapping keys never reach this shape.
 * `methods` is additive to the original id/display-name shape so existing discovery consumers keep working.
 */
export const PluginLoginProviderSchema = t.Object(
	{
		id: t.String(),
		displayName: t.String(),
		methods: t.Optional(t.Array(PluginLoginMethodDescriptorSchema)),
	},
	{ $id: "PluginLoginProvider" },
);

export type PluginLoginProvider = typeof PluginLoginProviderSchema.static;

/** `GET /auth/providers`: the enabled external authentication providers contributed by plugins. */
export const PluginLoginProvidersResponseSchema = t.Array(PluginLoginProviderSchema, { $id: "PluginLoginProvidersResponse" });

export type PluginLoginProvidersResponse = typeof PluginLoginProvidersResponseSchema.static;

/** `POST /auth/providers/:providerId/login`: username and password for a password-flow provider. */
export const PluginLoginBodySchema = t.Object(
	{
		username: t.String({ minLength: 1, maxLength: 255 }),
		password: t.String({ minLength: 1, maxLength: 1024 }),
	},
	{ $id: "PluginLoginBody" },
);

export type PluginLoginBody = typeof PluginLoginBodySchema.static;

/** `POST /auth/providers/:providerId/begin`: start a redirect or device flow through a plugin provider. */
export const PluginAuthBeginRequestSchema = t.Object(
	{
		methodId: t.String({ minLength: 1, maxLength: 64 }),
		redirectUri: t.Optional(t.String({ maxLength: 2048 })),
	},
	{ $id: "PluginAuthBeginRequest" },
);

export type PluginAuthBeginRequest = typeof PluginAuthBeginRequestSchema.static;

/** Redirect challenge from plugin-auth begin: send the browser to `url` and echo `state` on completion. */
export const PluginAuthRedirectChallengeSchema = t.Object(
	{
		type: t.Literal("redirect"),
		url: t.String(),
		state: t.String(),
		expiresIn: t.Optional(t.Number()),
	},
	{ $id: "PluginAuthRedirectChallenge" },
);

export type PluginAuthRedirectChallenge = typeof PluginAuthRedirectChallengeSchema.static;

/** Device challenge from plugin-auth begin: show `verificationUrl` (and `userCode`) and poll completion until `expiresIn`. */
export const PluginAuthDeviceChallengeSchema = t.Object(
	{
		type: t.Literal("device"),
		deviceCode: t.String(),
		verificationUrl: t.String(),
		expiresIn: t.Number(),
		userCode: t.Optional(t.String()),
		interval: t.Optional(t.Number()),
	},
	{ $id: "PluginAuthDeviceChallenge" },
);

export type PluginAuthDeviceChallenge = typeof PluginAuthDeviceChallengeSchema.static;

/** `POST /auth/providers/:providerId/begin` response: the redirect or device challenge to continue the flow with. */
export const PluginAuthBeginChallengeSchema = t.Union([PluginAuthRedirectChallengeSchema, PluginAuthDeviceChallengeSchema], {
	$id: "PluginAuthBeginChallenge",
});

export type PluginAuthBeginChallenge = typeof PluginAuthBeginChallengeSchema.static;

/** `POST /auth/providers/:providerId/complete`: finish a redirect or device flow started with begin. */
export const PluginAuthCompleteRequestSchema = t.Object(
	{
		methodId: t.String({ minLength: 1, maxLength: 64 }),
		/** Echoed by the external provider; validated against the single-use host state. */
		state: t.Optional(t.String({ maxLength: 512 })),
		/** Optional echo of the host-built redirect target from begin; validated against the stored flow. */
		redirectUri: t.Optional(t.String({ maxLength: 2048 })),
		code: t.Optional(t.String({ maxLength: 4096 })),
		deviceCode: t.Optional(t.String({ maxLength: 512 })),
		params: t.Optional(t.Record(t.String(), t.String())),
	},
	{ $id: "PluginAuthCompleteRequest" },
);

export type PluginAuthCompleteRequest = typeof PluginAuthCompleteRequestSchema.static;
