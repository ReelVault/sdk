import { PaginatedResponseSchema } from "./api";
import { ResourceActionsSchema } from "./contract/actions";
import type { SelectFields } from "./contract/fields";
import { PaginationMetaSchema } from "./contract/pagination";
import { ErrorCodeSchema } from "./errors";
import { ProfilePinSchema } from "./profile.types";
import { t } from "./schema-t";

export const AdminUserSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		email: t.String({ format: "email" }),
		role: t.Union([t.Literal("admin"), t.Literal("user")]),
		banned: t.Boolean(),
		banReason: t.Nullable(t.String()),
		banExpires: t.Nullable(t.String({ format: "date-time" })),
		twoFactorEnabled: t.Boolean(),
		/** Per-user session limits; null means inherit the server lifetime and no idle timeout. */
		sessionLifetimeSeconds: t.Optional(t.Nullable(t.Integer({ minimum: 60 }))),
		sessionIdleSeconds: t.Optional(t.Nullable(t.Integer({ minimum: 60 }))),
		/** When the user's most recent session was last used; null when the user has no session. */
		lastActiveAt: t.Nullable(t.String({ format: "date-time" })),
		/** Sessions of the user that have not expired yet. */
		activeSessionCount: t.Integer({ minimum: 0 }),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
		/** Server-owned policy for what the administrator may do to this user. */
		actions: t.Optional(ResourceActionsSchema),
	},
	{ $id: "AdminUser" },
);

export type AdminUser = typeof AdminUserSchema.static;

export const AdminUserProfileSchema = t.Object(
	{
		id: t.String(),
		userId: t.String(),
		name: t.String(),
		avatarUrl: t.Nullable(t.String()),
		hasPin: t.Boolean(),
		/** The profile policy that restricts this profile; `null` means unrestricted. */
		policyId: t.Optional(t.Nullable(t.String())),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
	},
	{ $id: "AdminUserProfile" },
);

export type AdminUserProfile = typeof AdminUserProfileSchema.static;

export const AdminUsersPageSchema = t.Object(
	{
		...PaginationMetaSchema.properties,
		data: t.Array(AdminUserSchema),
	},
	{ $id: "AdminUsersPage" },
);

/** A `GET /admin/users` page with the caller's field projection applied to each row. */
export type AdminUsersPage<F extends string = string> = Omit<typeof AdminUsersPageSchema.static, "data"> & {
	data: Array<SelectFields<AdminUser, F>>;
};

/** One signed-in session of a user, as the admin session preview shows it (never the token). */
export const AdminUserSessionSchema = t.Object(
	{
		id: t.String(),
		ipAddress: t.Nullable(t.String()),
		userAgent: t.Nullable(t.String()),
		createdAt: t.String({ format: "date-time" }),
		updatedAt: t.String({ format: "date-time" }),
		expiresAt: t.String({ format: "date-time" }),
	},
	{ $id: "AdminUserSession" },
);

export type AdminUserSession = typeof AdminUserSessionSchema.static;

export const AdminUserSessionsPageSchema = PaginatedResponseSchema(AdminUserSessionSchema);

export type AdminUserSessionsPage = typeof AdminUserSessionsPageSchema.static;

/** `POST /admin/sessions/bulk-revoke` — explicit ids and/or a resolved scope; dry run changes nothing. */
export const RevokeUsersSessionsSchema = t.Object(
	{
		userIds: t.Optional(t.Array(t.String({ minLength: 1, maxLength: 64 }), { minItems: 1, maxItems: 100 })),
		role: t.Optional(t.Union([t.Literal("admin"), t.Literal("user")])),
		banned: t.Optional(t.Boolean()),
		inactiveDays: t.Optional(t.Integer({ minimum: 1, maximum: 3650 })),
		excludeSelf: t.Optional(t.Boolean()),
		dryRun: t.Optional(t.Boolean()),
	},
	{ $id: "RevokeUsersSessions" },
);

export type RevokeUsersSessions = typeof RevokeUsersSessionsSchema.static;
export const RevokeUsersSessionsResultResultsItemSchema = t.Object(
	{
		id: t.String(),
		status: t.Union([t.Literal("revoked"), t.Literal("would_revoke"), t.Literal("skipped")]),
		errorCode: t.Optional(ErrorCodeSchema),
	},
	{ $id: "RevokeUsersSessionsResultResultsItem" },
);

export type RevokeUsersSessionsResultResultsItem = typeof RevokeUsersSessionsResultResultsItemSchema.static;

export const RevokeUsersSessionsResultSchema = t.Object(
	{
		matched: t.Integer({ minimum: 0 }),
		affected: t.Integer({ minimum: 0 }),
		results: t.Array(RevokeUsersSessionsResultResultsItemSchema),
	},
	{ $id: "RevokeUsersSessionsResult" },
);

export type RevokeUsersSessionsResult = typeof RevokeUsersSessionsResultSchema.static;

export const AdminCreateUserSchema = t.Object(
	{
		name: t.String({ minLength: 1, maxLength: 100 }),
		email: t.String({ format: "email" }),
		password: t.String({ minLength: 8, maxLength: 128 }),
		role: t.Optional(t.Union([t.Literal("admin"), t.Literal("user")])),
	},
	{ $id: "AdminCreateUser" },
);

export type AdminCreateUser = typeof AdminCreateUserSchema.static;

/** `PATCH /admin/users/:id` — role, block state and the per-user session policy; a null session limit inherits the server default. */
export const AdminUpdateUserSchema = t.Object(
	{
		role: t.Optional(t.Union([t.Literal("admin"), t.Literal("user")])),
		banned: t.Optional(t.Boolean()),
		banReason: t.Optional(t.Nullable(t.String({ maxLength: 500 }))),
		sessionLifetimeSeconds: t.Optional(t.Nullable(t.Integer({ minimum: 60 }))),
		sessionIdleSeconds: t.Optional(t.Nullable(t.Integer({ minimum: 60 }))),
	},
	{ $id: "AdminUpdateUser" },
);

export type AdminUpdateUser = typeof AdminUpdateUserSchema.static;

export const AdminCreateUserProfileSchema = t.Object(
	{
		name: t.String({ minLength: 1, maxLength: 100 }),
		avatarUrl: t.Optional(t.Nullable(t.String({ maxLength: 2048 }))),
		pin: t.Optional(t.Nullable(ProfilePinSchema)),
		/** The profile policy that restricts this profile; `null` means unrestricted. */
		policyId: t.Optional(t.Nullable(t.String())),
	},
	{ $id: "AdminCreateUserProfile" },
);

export type AdminCreateUserProfile = typeof AdminCreateUserProfileSchema.static;

export const AdminUpdateUserProfileSchema = t.Partial(AdminCreateUserProfileSchema, { $id: "AdminUpdateUserProfile" });

export type AdminUpdateUserProfile = typeof AdminUpdateUserProfileSchema.static;

export const AdminSetUserPasswordSchema = t.Object(
	{
		newPassword: t.String({ minLength: 8, maxLength: 128 }),
	},
	{ $id: "AdminSetUserPassword" },
);

export type AdminSetUserPassword = typeof AdminSetUserPasswordSchema.static;

/** A registration invite as `POST /admin/registration-invites` issues it; the token is shown once. */
export const RegistrationInviteSchema = t.Object(
	{
		id: t.String(),
		token: t.String({ description: "The single-use token to hand to the invited person. It cannot be read again." }),
		expiresInHours: t.Integer({ minimum: 1 }),
		expiresAt: t.String({ format: "date-time" }),
	},
	{ $id: "RegistrationInvite" },
);

export type RegistrationInvite = typeof RegistrationInviteSchema.static;

/** An invite that can still be used, as `GET /admin/registration-invites` lists it (never the token). */
export const RegistrationInviteSummarySchema = t.Object(
	{
		id: t.String(),
		createdByUserId: t.Nullable(t.String()),
		createdAt: t.String({ format: "date-time" }),
		expiresAt: t.String({ format: "date-time" }),
	},
	{ $id: "RegistrationInviteSummary" },
);

export type RegistrationInviteSummary = typeof RegistrationInviteSummarySchema.static;

export const RegistrationInvitesPageSchema = PaginatedResponseSchema(RegistrationInviteSummarySchema);

export type RegistrationInvitesPage = typeof RegistrationInvitesPageSchema.static;
