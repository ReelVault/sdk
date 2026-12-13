import { AdminUserProfileSchema, AdminUserSchema, AdminUserSessionsPageSchema } from "./admin";
import type { FieldsQuery } from "./contract/fields";
import { t } from "./schema-t";
import { EntitySchema } from "./schema-utils";

export const UserSchema = EntitySchema(
	t.Object({
		id: t.String(),
		name: t.String(),
		email: t.String(),
		emailVerified: t.Boolean(),
		image: t.Nullable(t.String()),
		role: t.String(),
		banned: t.Boolean(),
		banReason: t.Nullable(t.String()),
		banExpires: t.Nullable(t.Date()),
		twoFactorEnabled: t.Boolean(),
		/** Per-user session policy; null means inherit the server lifetime and no idle timeout. */
		sessionLifetimeSeconds: t.Nullable(t.Integer()),
		sessionIdleSeconds: t.Nullable(t.Integer()),
	}),
	"User",
);

export type User = typeof UserSchema.static;

/** The `include` values `GET /admin/users/:id` accepts; every fragment is off by default. */
export type UserInclude = "profiles" | "sessions";

/** Query of `GET /admin/users/:id`: `fields` projects the core row, `include` adds the named fragments. */
export type UserByIdQuery<F extends string = string> = FieldsQuery<F> & { include?: UserInclude[] | undefined };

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
