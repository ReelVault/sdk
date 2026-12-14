import { t } from "./schema-t";
import { WireTimestamp } from "./schema-utils";

/** A sign-in session as clients may see it: the credential itself (`token`) is never sent. */
export const SessionSchema = t.Object(
	{
		id: t.String(),
		userId: t.String(),
		ipAddress: t.Nullable(t.String()),
		userAgent: t.Nullable(t.String()),
		impersonatedBy: t.Nullable(t.String()),
		expiresAt: WireTimestamp,
		createdAt: WireTimestamp,
		updatedAt: WireTimestamp,
	},
	{ $id: "Session" },
);

export type Session = typeof SessionSchema.static;
