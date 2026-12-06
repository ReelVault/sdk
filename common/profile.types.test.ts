import { expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { checkProperty, stringOf } from "../tests/helpers/property.helper";
import { CreateProfileSchema, ProfilePinSchema, SwitchProfileSchema, UpdateProfileSchema } from "./profile.types";

test("every profile entry point applies the same 4-8 character PIN rule", () => {
	checkProperty(
		stringOf("abcXYZ0123 -_!", { maxLength: 12 }),
		(pin) => {
			const accepted = pin.length >= 4 && pin.length <= 8;

			expect(Value.Check(ProfilePinSchema, pin)).toBe(accepted);
			expect(Value.Check(CreateProfileSchema, { name: "Profile", pin })).toBe(accepted);
			expect(Value.Check(UpdateProfileSchema, { pin })).toBe(accepted);
			expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1", pin })).toBe(accepted);
		},
		{ runs: 300, seed: 0x50494e53 },
	);
});

test("only the update form can clear a PIN, and every form can omit it", () => {
	expect(Value.Check(UpdateProfileSchema, { pin: null })).toBe(true);
	expect(Value.Check(CreateProfileSchema, { name: "Profile", pin: null })).toBe(false);
	expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1", pin: null })).toBe(false);

	expect(Value.Check(CreateProfileSchema, { name: "Profile" })).toBe(true);
	expect(Value.Check(UpdateProfileSchema, {})).toBe(true);
	expect(Value.Check(SwitchProfileSchema, { profileId: "profile-1" })).toBe(true);
});
