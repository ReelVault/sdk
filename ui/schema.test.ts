import { describe, expect, test } from "bun:test";
import { button, empty, numberField, selectField, switchField, text, textareaField, textField } from "./schema";

describe("ui field builders", () => {
	test("builders stamp the input and keep the spec fields", () => {
		expect(textField({ name: "title", label: "Title", required: true })).toEqual({
			type: "field",
			input: "text",
			name: "title",
			label: "Title",
			required: true,
		});
		expect(textareaField({ name: "bio", label: "Bio", rows: 4 })).toEqual({
			type: "field",
			input: "textarea",
			name: "bio",
			label: "Bio",
			rows: 4,
		});
		expect(numberField({ name: "age", label: "Age", min: 0, max: 120, step: 1 })).toEqual({
			type: "field",
			input: "number",
			name: "age",
			label: "Age",
			min: 0,
			max: 120,
			step: 1,
		});
		expect(selectField({ name: "severity", label: "Severity", options: [{ label: "Low", value: "low" }] })).toEqual({
			type: "field",
			input: "select",
			name: "severity",
			label: "Severity",
			options: [{ label: "Low", value: "low" }],
		});
		expect(switchField({ name: "enabled", label: "Enabled", default: true })).toEqual({
			type: "field",
			input: "switch",
			name: "enabled",
			label: "Enabled",
			default: true,
		});
	});

	test("select requires options and the other inputs refuse the fields that do not belong to them", () => {
		// @ts-expect-error a select without options renders an empty dropdown
		selectField({ name: "severity", label: "Severity" });
		// @ts-expect-error a select with an empty options list renders an empty dropdown
		selectField({ name: "severity", label: "Severity", options: [] });
		// @ts-expect-error only select fields carry options
		textField({ name: "title", label: "Title", options: [{ label: "A", value: "a" }] });
		// @ts-expect-error only number fields carry numeric bounds
		textField({ name: "title", label: "Title", min: 1 });
		// @ts-expect-error only textarea fields carry a row count
		textField({ name: "title", label: "Title", rows: 3 });
		// @ts-expect-error select fields carry no numeric bounds
		selectField({ name: "severity", label: "Severity", options: [{ label: "Low", value: "low" }], step: 1 });
	});
});

describe("empty state builder", () => {
	test("keeps the title, description and optional action button", () => {
		const action = button("Reload", { type: "refresh" }, { variant: "outline" });

		expect(empty()).toEqual({ type: "empty" });
		expect(empty({ title: "No reports", description: "Nothing has been submitted yet.", action })).toEqual({
			type: "empty",
			title: "No reports",
			description: "Nothing has been submitted yet.",
			action: { type: "button", label: "Reload", action: { type: "refresh" }, variant: "outline" },
		});
	});

	test("only accepts a button node as the action", () => {
		// @ts-expect-error an empty state action must be a button node
		empty({ action: text("Not a button") });
	});
});
