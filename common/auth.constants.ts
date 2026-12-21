/**
 * Account password length accepted by the server: registration, setup and
 * password change require 8-128 characters, the same cap the admin password
 * routes and password recovery declare, and better-auth refuses anything
 * longer. Password content is unrestricted; only the length is a contract
 * rule. The credential-checking fields (sign-in, the current password) stay
 * unbounded so a password stored before the cap can still be used.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** True when `password` fits the server's account password length rule (8-128 characters, any content). */
export function isValidPassword(password: string): boolean {
	return password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;
}

/** Maximum username length on public registration and the stored account name. */
export const USERNAME_MAX_LENGTH = 32;
/** Maximum display-name length for an account and its public profile row. */
export const ACCOUNT_NAME_MAX_LENGTH = 100;
