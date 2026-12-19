import { AuthUserSchema } from "./auth-user";
import { t } from "./schema-t";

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

export const TWO_FACTOR_METHODS = ["totp", "backupCode"] as const;

/** Maximum length of a two-factor code (TOTP or one-time backup code). */
export const TWO_FACTOR_CODE_MAX_LENGTH = 64;

/** `POST /auth/two-factor/verify`: the code for the chosen method. */
export const TwoFactorVerifyRequestSchema = t.Object(
	{ method: TwoFactorMethodSchema, code: t.String({ minLength: 1, maxLength: TWO_FACTOR_CODE_MAX_LENGTH }) },
	{ $id: "TwoFactorVerifyRequest", additionalProperties: false },
);

export type TwoFactorVerifyRequest = typeof TwoFactorVerifyRequestSchema.static;

/** `POST /me/two-factor/confirm`: a 6-digit authenticator code. */
export const TwoFactorConfirmRequestSchema = t.Object(
	{ code: t.String({ minLength: 6, maxLength: TWO_FACTOR_CODE_MAX_LENGTH }) },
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
