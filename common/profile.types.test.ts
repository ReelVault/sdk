import { expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import { checkProperty, stringOf } from "../tests/helpers/property.helper";
import {
	CreateProfileSchema,
	isValidProfilePin,
	isValidProfileUnlockPin,
	PROFILE_PIN_MAX_LENGTH,
	PROFILE_PIN_MIN_LENGTH,
	PROFILE_UNLOCK_PIN_MAX_LENGTH,
	PROFILE_UNLOCK_PIN_MIN_LENGTH,
	ProfilePinSchema,
	SwitchProfileSchema,
	UpdateProfileSchema,
} from "./profile.types";

const PIN_CHARACTERS = "0123456789abcXYZ -_!";
const DIGIT_PIN = /^[0-9]{4,8}$/;

test("setting a PIN accepts exactly 4-8 digits", () => {
	checkProperty(
		stringOf(PIN_CHARACTERS, { maxLength: 12 }),
		(pin) => {
			const accepted = DIGIT_PIN.test(pin);

			expect(Value.Check(ProfilePinSchema, pin)).toBe(accepted);
			expect(Value.Check(CreateProfileSchema, { name: "Profile", pin })).toBe(accepted);
			expect(Value.Check(UpdateProfileSchema, { pin })).toBe(accepted);
		},
		{ runs: 300, seed: 0x50494e53 },
	);
});

test("switching keeps accepting a legacy 4-8 character PIN so an old profile stays openable", () => {
	checkProperty(
		stringOf(PIN_CHARACTERS, { maxLength: 12 }),
		(pin) => {
			const accepted = pin.length >= 4 && pin.length <= 8;

			expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1", pin })).toBe(accepted);
		},
		{ runs: 300, seed: 0x50494e53 },
	);

	// A profile created before the digit-only rule may hold a letter PIN; switching must still verify it.
	expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1", pin: "ab12" })).toBe(true);
	expect(Value.Check(ProfilePinSchema, "ab12")).toBe(false);
	expect(Value.Check(CreateProfileSchema, { name: "Profile", pin: "ab12" })).toBe(false);
	expect(Value.Check(UpdateProfileSchema, { pin: "ab12" })).toBe(false);
});

test("only the update form can clear a PIN, and every form can omit it", () => {
	expect(Value.Check(UpdateProfileSchema, { pin: null })).toBe(true);
	expect(Value.Check(CreateProfileSchema, { name: "Profile", pin: null })).toBe(false);
	expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1", pin: null })).toBe(false);

	expect(Value.Check(CreateProfileSchema, { name: "Profile" })).toBe(true);
	expect(Value.Check(UpdateProfileSchema, {})).toBe(true);
	expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1" })).toBe(true);
});

test("PIN length bounds come from the profile schemas", () => {
	expect(PROFILE_PIN_MIN_LENGTH).toBe(4);
	expect(PROFILE_PIN_MAX_LENGTH).toBe(8);
	expect(PROFILE_UNLOCK_PIN_MIN_LENGTH).toBe(4);
	expect(PROFILE_UNLOCK_PIN_MAX_LENGTH).toBe(8);
	expect(ProfilePinSchema.minLength).toBe(PROFILE_PIN_MIN_LENGTH);
	expect(ProfilePinSchema.maxLength).toBe(PROFILE_PIN_MAX_LENGTH);
	expect(SwitchProfileSchema.properties.pin.minLength).toBe(PROFILE_UNLOCK_PIN_MIN_LENGTH);
	expect(SwitchProfileSchema.properties.pin.maxLength).toBe(PROFILE_UNLOCK_PIN_MAX_LENGTH);
});

test("setting a PIN accepts only 4-8 ASCII digits, matching ProfilePinSchema", () => {
	const cases: Array<[string, boolean]> = [
		["", false],
		["123", false],
		["1234", true],
		["12345678", true],
		["123456789", false],
		["ab12", false],
		["12a4", false],
		["１２３４", false],
		["١٢٣٤", false],
		["1234 ", false],
		[" 1234", false],
	];

	for (const [pin, valid] of cases) {
		expect(isValidProfilePin(pin)).toBe(valid);
		expect(Value.Check(ProfilePinSchema, pin)).toBe(valid);
	}
});

test("unlocking accepts any 4-8 characters, including legacy letter PINs, matching SwitchProfileSchema", () => {
	const cases: Array<[string, boolean]> = [
		["", false],
		["abc", false],
		["123", false],
		["1234", true],
		["ab12", true],
		["a-b_12", true],
		["12345678", true],
		["123456789", false],
		["１２３４", true],
		["١٢٣٤", true],
	];

	for (const [pin, valid] of cases) {
		expect(isValidProfileUnlockPin(pin)).toBe(valid);
		expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1", pin })).toBe(valid);
	}
});
