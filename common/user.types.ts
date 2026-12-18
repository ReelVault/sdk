import { AdminUserProfileSchema, AdminUserSchema, AdminUserSessionsPageSchema } from "./admin";
import { AccountRoleSchema } from "./auth-user";
import { t } from "./schema-t";
import { EntitySchema, WireTimestamp } from "./schema-utils";

export const UserSchema = EntitySchema(
	t.Object({
		id: t.String(),
		name: t.String(),
		email: t.String(),
		emailVerified: t.Boolean(),
		image: t.Nullable(t.String()),
		role: AccountRoleSchema,
		banned: t.Boolean(),
		banReason: t.Nullable(t.String()),
		banExpires: t.Nullable(WireTimestamp),
		twoFactorEnabled: t.Boolean(),
		/** Per-user session policy; null means inherit the server lifetime and no idle timeout. */
		sessionLifetimeSeconds: t.Nullable(t.Integer()),
		sessionIdleSeconds: t.Nullable(t.Integer()),
	}),
	"User",
);

export type User = typeof UserSchema.static;

/** The `include` values `GET /admin/users/:id` accepts; every fragment is off by default. */
export const USER_INCLUDES = ["profiles", "sessions"] as const;

export type UserInclude = (typeof USER_INCLUDES)[number];

/** Query of `GET /admin/users/:id`: the core row always rides in full; `include` adds the named fragments. */
export interface UserByIdQuery {
	include?: UserInclude[] | undefined;
}

/**
 * `GET /admin/users/:id` response: the frozen admin core row always, and each
 * `include` fragment — its profiles (exactly as the profiles route returns
 * them, never a PIN value) or its active sessions page (exactly as the
 * sessions route returns it) — only when its value was requested.
 */
export const UserByIdResponseSchema = t.Composite(
	[
		AdminUserSchema,
		t.Object({
			profiles: t.Optional(t.Array(AdminUserProfileSchema)),
			sessions: t.Optional(AdminUserSessionsPageSchema),
		}),
	],
	{ $id: "UserByIdResponse" },
);

export type UserByIdResponse = typeof UserByIdResponseSchema.static;
