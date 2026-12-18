import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/** The two account roles the server exposes; unknown stored values are normalized to `"user"`. */
export const ACCOUNT_ROLES = ["admin", "user"] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const AccountRoleSchema = t.Union([t.Literal("admin"), t.Literal("user")], { $id: "AccountRole" });

export const AuthUserSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		email: t.String({ format: "email" }),
		emailVerified: t.Boolean(),
		image: t.Nullable(t.String()),
		role: AccountRoleSchema,
		twoFactorEnabled: t.Boolean(),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "AuthUser" },
);

export type AuthUser = typeof AuthUserSchema.static;
