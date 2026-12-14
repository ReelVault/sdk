import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

export const AuthUserSchema = t.Object(
	{
		id: t.String(),
		name: t.String(),
		email: t.String({ format: "email" }),
		emailVerified: t.Boolean(),
		image: t.Nullable(t.String()),
		role: t.String(),
		twoFactorEnabled: t.Boolean(),
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "AuthUser" },
);

export type AuthUser = typeof AuthUserSchema.static;
