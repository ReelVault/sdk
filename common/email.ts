/**
 * The server's `email` format rule, registered on TypeBox below and mirrored by
 * raw `Value.Check` format setup on the server. Requires a dotted domain with
 * at least two labels (so `user@localhost` is refused).
 */
export const EMAIL_PATTERN =
	/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

/** True when `value` matches the server's `email` format exactly (no trimming; surrounding whitespace is rejected). */
export function isValidEmail(value: string): boolean {
	return EMAIL_PATTERN.test(value);
}
