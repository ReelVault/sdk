import { PaginatedResponseSchema } from "./api";
import { AuthUserSchema } from "./auth-user";
import type { PaginatedResponse } from "./contract/pagination";
import { EffectiveProfilePolicySchema } from "./profile-policy.types";
import { t } from "./schema-t";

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

export * from "./auth-user";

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
export * from "./plugin-login";
export * from "./quick-connect.types";
export * from "./two-factor";
