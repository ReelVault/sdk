/** Length bounds of a PIN when setting or changing it: 4-8 ASCII digits. */
export const PROFILE_PIN_MIN_LENGTH = 4;
export const PROFILE_PIN_MAX_LENGTH = 8;

/** Length bounds of a PIN when unlocking a profile: 4-8 arbitrary characters. */
export const PROFILE_UNLOCK_PIN_MIN_LENGTH = 4;
export const PROFILE_UNLOCK_PIN_MAX_LENGTH = 8;

/** Profile PIN pattern used by profile writes: 4-8 ASCII digits. */
export const PROFILE_PIN_PATTERN = "^[0-9]{4,8}$";

const PROFILE_PIN_REGEX = new RegExp(PROFILE_PIN_PATTERN);

/**
 * True when a PIN can be set or changed: 4-8 ASCII digits, matching
 * `ProfilePinSchema`. The PIN is optional in profile forms, but an empty
 * string is not a valid PIN; callers handle "no PIN" separately.
 */
export function isValidProfilePin(pin: string): boolean {
	return PROFILE_PIN_REGEX.test(pin);
}

/**
 * True when a PIN can unlock a profile: 4-8 characters of any kind, matching
 * `SwitchProfileSchema`. Profiles created before the digit-only rule can hold
 * a letter PIN, so unlocking must not apply the digit rule.
 */
export function isValidProfileUnlockPin(pin: string): boolean {
	return pin.length >= PROFILE_UNLOCK_PIN_MIN_LENGTH && pin.length <= PROFILE_UNLOCK_PIN_MAX_LENGTH;
}
