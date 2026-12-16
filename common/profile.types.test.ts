import { expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { checkProperty, stringOf } from "../tests/helpers/property.helper";
import { CreateProfileSchema, ProfilePinSchema, SwitchProfileSchema, UpdateProfileSchema } from "./profile.types";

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
