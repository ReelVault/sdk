import { t } from "./schema-t";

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
