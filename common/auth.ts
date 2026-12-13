import { t } from "elysia/type-system";
import { PaginatedResponseSchema } from "./api";
import type { PaginatedResponse } from "./pagination";
import { EffectiveProfilePolicySchema } from "./profile-policy.types";

export const RegisterRequestSchema = t.Object(
	{
		email: t.String({ format: "email" }),
		password: t.String({ minLength: 8 }),
		username: t.String({ minLength: 3 }),
	},
	{ $id: "RegisterRequest" },
);

export type RegisterRequest = typeof RegisterRequestSchema.static;

export const SetupAdminRequestSchema = t.Object(
	{
		name: t.String({ minLength: 1 }),
		email: t.String({ format: "email" }),
		password: t.String({ minLength: 8 }),
	},
	{ $id: "SetupAdminRequest" },
);

export type SetupAdminRequest = typeof SetupAdminRequestSchema.static;

export const LoginRequestSchema = t.Object(
	{
		email: t.String({ format: "email" }),
		password: t.String(),
	},
	{ $id: "LoginRequest" },
);

export type LoginRequest = typeof LoginRequestSchema.static;

export const AuthUserSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		email: t.String({ format: "email" }),
		emailVerified: t.Boolean(),
		image: t.Nullable(t.String()),
		role: t.String(),
		twoFactorEnabled: t.Boolean(),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "AuthUser" },
);

export type AuthUser = typeof AuthUserSchema.static;

export const AuthSessionSchema = t.Object(
	{
		id: t.String(),
		userId: t.String(),
		expiresAt: t.String({ format: "date-time" }),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "AuthSession", additionalProperties: false },
);

export type AuthSession = typeof AuthSessionSchema.static;

export const ActiveSessionSchema = t.Object(
	{
		id: t.String(),
		ipAddress: t.Nullable(t.String()),
		userAgent: t.Nullable(t.String()),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
		expiresAt: t.String({ format: "date-time" }),
		isCurrent: t.Boolean(),
	},
	{ $id: "ActiveSession" },
);

export type ActiveSession = typeof ActiveSessionSchema.static;

export const ActiveSessionsResponseSchema = PaginatedResponseSchema(ActiveSessionSchema);

export type ActiveSessionsResponse = PaginatedResponse<ActiveSession>;

export const AuthProfileSchema = t.Object(
	{
		id: t.String(),
		userId: t.String(),
		name: t.String(),
		avatarUrl: t.Nullable(t.String()),
		policyId: t.Nullable(t.String()),
		/** The rules the server enforces for this profile, resolved from its policy. */
		policy: EffectiveProfilePolicySchema,
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "AuthProfile", additionalProperties: false },
);

export type AuthProfile = typeof AuthProfileSchema.static;

export const RegisterResponseSchema = t.Object(
	{
		token: t.Nullable(t.String()),
		user: AuthUserSchema,
	},
	{ $id: "RegisterResponse" },
);

export type RegisterResponse = typeof RegisterResponseSchema.static;

export const LoginResponseSchema = t.Object(
	{
		token: t.String(),
		user: AuthUserSchema,
		redirect: t.Boolean(),
		url: t.Optional(t.String()),
		twoFactorRedirect: t.Optional(t.Boolean()),
		twoFactorMethods: t.Optional(t.Array(t.String())),
	},
	{ $id: "LoginResponse" },
);

export type LoginResponse = typeof LoginResponseSchema.static;

export const ChangePasswordRequestSchema = t.Object(
	{
		currentPassword: t.String({ minLength: 1 }),
		newPassword: t.String({ minLength: 8 }),
	},
	{ $id: "ChangePasswordRequest" },
);

export type ChangePasswordRequest = typeof ChangePasswordRequestSchema.static;

/** Every other session is revoked; the current one continues under the returned token. */
export const ChangePasswordResponseSchema = t.Object(
	{
		token: t.Nullable(t.String()),
		user: AuthUserSchema,
	},
	{ $id: "ChangePasswordResponse" },
);

export type ChangePasswordResponse = typeof ChangePasswordResponseSchema.static;

export const LogoutResponseSchema = t.Object(
	{
		success: t.Boolean(),
	},
	{ $id: "LogoutResponse" },
);

export type LogoutResponse = typeof LogoutResponseSchema.static;

export const SessionResponseSchema = t.Object(
	{
		session: t.Nullable(AuthSessionSchema),
		user: t.Nullable(AuthUserSchema),
		profile: t.Nullable(AuthProfileSchema),
	},
	{ $id: "SessionResponse" },
);

export type SessionResponse = typeof SessionResponseSchema.static;

export const QuickConnectInitiateResponseSchema = t.Object(
	{
		code: t.String(),
		secret: t.String(),
		expiresIn: t.Number(),
		/** The link that encodes the code for a QR scan, when the server sends one. See `buildQuickConnectUrl`. */
		url: t.Optional(t.String({ minLength: 1 })),
	},
	{ $id: "QuickConnectInitiateResponse" },
);

export type QuickConnectInitiateResponse = typeof QuickConnectInitiateResponseSchema.static;

export const QuickConnectCheckResponseSchema = t.Object(
	{
		authenticated: t.Boolean(),
		token: t.Optional(t.String()),
		user: t.Optional(AuthUserSchema),
		redirect: t.Optional(t.Boolean()),
	},
	{ $id: "QuickConnectCheckResponse" },
);

export type QuickConnectCheckResponse = typeof QuickConnectCheckResponseSchema.static;

export const QuickConnectAuthorizeRequestSchema = t.Object(
	{
		code: t.String({ minLength: 4, maxLength: 32 }),
	},
	{ $id: "QuickConnectAuthorizeRequest" },
);

/** The device that started a quick connect request. Shown to the user who authorizes the code, so they can tell which device is asking. */
export const QuickConnectInitiatorSchema = t.Object(
	{
		/** The initiating device's user agent, or null when it sent none. */
		userAgent: t.Nullable(t.String()),
		/** The initiating device's client address, or null when the server does not know it. */
		address: t.Nullable(t.String()),
		/** When the device initiated the request. */
		initiatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "QuickConnectInitiator" },
);

export type QuickConnectInitiator = typeof QuickConnectInitiatorSchema.static;

/** `POST /auth/quick-connect/request`: what a user reads about a code before authorizing it. `initiator` is absent from servers that do not send it. */
export const QuickConnectRequestResponseSchema = t.Object(
	{
		code: t.String(),
		initiator: t.Optional(QuickConnectInitiatorSchema),
	},
	{ $id: "QuickConnectRequestResponse" },
);

export type QuickConnectRequestResponse = typeof QuickConnectRequestResponseSchema.static;

export const QuickConnectGenerateResponseSchema = t.Object(
	{
		code: t.String(),
		expiresIn: t.Number(),
	},
	{ $id: "QuickConnectGenerateResponse" },
);

export type QuickConnectGenerateResponse = typeof QuickConnectGenerateResponseSchema.static;

export const QuickConnectRedeemRequestSchema = t.Object(
	{
		code: t.String({ minLength: 4, maxLength: 32 }),
	},
	{ $id: "QuickConnectRedeemRequest" },
);

/** Backup codes the signed-in account can still use. `remaining` is null when the record cannot be read; the codes themselves are never returned. */
/** `GET /me/two-factor` core: whether two-factor is on and how many one-time backup codes are left. */
export const TwoFactorStatusSchema = t.Object(
	{
		enabled: t.Boolean(),
		/** `null` while two-factor is off. The codes themselves are never returned. */
		backupCodesRemaining: t.Nullable(t.Integer({ minimum: 0 })),
	},
	{ $id: "TwoFactorStatus" },
);

export type TwoFactorStatus = typeof TwoFactorStatusSchema.static;

/** The way a two-factor sign-in is answered. */
export const TwoFactorMethodSchema = t.Union([t.Literal("totp"), t.Literal("backupCode")], { $id: "TwoFactorMethod" });

export type TwoFactorMethod = typeof TwoFactorMethodSchema.static;

export const TWO_FACTOR_METHODS: readonly TwoFactorMethod[] = ["totp", "backupCode"];

/** `POST /auth/two-factor/verify`: the code for the chosen method. */
export const TwoFactorVerifyRequestSchema = t.Object(
	{ method: TwoFactorMethodSchema, code: t.String({ minLength: 1 }) },
	{ $id: "TwoFactorVerifyRequest", additionalProperties: false },
);

export type TwoFactorVerifyRequest = typeof TwoFactorVerifyRequestSchema.static;

/** `POST /me/two-factor/confirm`: a 6-digit authenticator code. */
export const TwoFactorConfirmRequestSchema = t.Object(
	{ code: t.String({ minLength: 6 }) },
	{ $id: "TwoFactorConfirmRequest", additionalProperties: false },
);

export type TwoFactorConfirmRequest = typeof TwoFactorConfirmRequestSchema.static;

/** `POST /me/two-factor`: the otpauth URI to scan and the one-time backup codes. */
export const TwoFactorEnrollmentSchema = t.Object(
	{ totpURI: t.String(), backupCodes: t.Array(t.String()) },
	{ $id: "TwoFactorEnrollment" },
);

export type TwoFactorEnrollment = typeof TwoFactorEnrollmentSchema.static;

/** `POST /me/two-factor/backup-codes`: a fresh set of one-time codes. */
export const TwoFactorBackupCodesSchema = t.Object({ backupCodes: t.Array(t.String()) }, { $id: "TwoFactorBackupCodes" });

export type TwoFactorBackupCodes = typeof TwoFactorBackupCodesSchema.static;

/** `POST /auth/two-factor/verify` on sign-in: the new session token (also set as a cookie) and the signed-in user. */
export const TwoFactorSignInResponseSchema = t.Object(
	{ token: t.Nullable(t.String()), user: AuthUserSchema },
	{ $id: "TwoFactorSignInResponse" },
);

export type TwoFactorSignInResponse = typeof TwoFactorSignInResponseSchema.static;

/** `POST /auth/two-factor/disable`. */
export const TwoFactorDisableResponseSchema = t.Object({ status: t.Literal(true) }, { $id: "TwoFactorDisableResponse" });

export type TwoFactorDisableResponse = typeof TwoFactorDisableResponseSchema.static;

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
