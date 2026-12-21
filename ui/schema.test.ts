import { describe, expect, test } from "bun:test";

import {
	alert,
	badge,
	button,
	card,
	checkboxField,
	code,
	dateField,
	defineSchema,
	embed,
	empty,
	foreach,
	grid,
	heading,
	list,
	numberField,
	row,
	secretField,
	section,
	selectField,
	separator,
	stack,
	stats,
	switchField,
	table,
	tabs,
	text,
	textareaField,
	textField,
	when,
} from "./schema";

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

	test("text inputs accept length and pattern constraints while other inputs reject them", () => {
		const pattern = { source: "^[a-z]+$", flags: "" };

		expect(textField({ name: "slug", label: "Slug", minLength: 2, maxLength: 32, pattern })).toEqual({
			type: "field",
			input: "text",
			name: "slug",
			label: "Slug",
			minLength: 2,
			maxLength: 32,
			pattern,
		});
		expect(textareaField({ name: "bio", label: "Bio", maxLength: 200 })).toEqual({
			type: "field",
			input: "textarea",
			name: "bio",
			label: "Bio",
			maxLength: 200,
		});
		expect(secretField({ name: "token", label: "Token", maxLength: 128 })).toEqual({
			type: "field",
			input: "secret",
			name: "token",
			label: "Token",
			maxLength: 128,
		});
		// @ts-expect-error numeric inputs carry min/max, not text length
		numberField({ name: "age", label: "Age", maxLength: 3 });
		// @ts-expect-error selects carry no text pattern
		selectField({ name: "severity", label: "Severity", options: [{ label: "Low", value: "low" }], pattern });
		// @ts-expect-error switches carry no text constraints
		switchField({ name: "enabled", label: "Enabled", maxLength: 1 });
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

	test("the remaining inputs stamp their own input kind", () => {
		expect(checkboxField({ name: "agree", label: "Agree" })).toEqual({ type: "field", input: "checkbox", name: "agree", label: "Agree" });
		expect(secretField({ name: "token", label: "Token" })).toEqual({ type: "field", input: "secret", name: "token", label: "Token" });
		expect(dateField({ name: "since", label: "Since" })).toEqual({ type: "field", input: "date", name: "since", label: "Since" });
	});
});

describe("layout builders", () => {
	const children = [text("Hello")];

	test("containers keep their children and spread only their own options", () => {
		expect(stack(children)).toEqual({ type: "stack", children });
		expect(stack(children, { gap: 2 })).toEqual({ type: "stack", children, gap: 2 });
		expect(row(children)).toEqual({ type: "row", children });
		expect(row(children, { gap: 1, align: "between" })).toEqual({ type: "row", children, gap: 1, align: "between" });
		expect(grid(children)).toEqual({ type: "grid", children });
		expect(grid(children, { columns: 3, gap: 2 })).toEqual({ type: "grid", children, columns: 3, gap: 2 });
	});

	test("titled containers include the title and description only when given", () => {
		expect(card(children)).toEqual({ type: "card", children });
		expect(card(children, { title: "Details", description: "Everything about it" })).toEqual({
			type: "card",
			children,
			title: "Details",
			description: "Everything about it",
		});
		expect(section(children)).toEqual({ type: "section", children });
		expect(section(children, { title: "More" })).toEqual({ type: "section", children, title: "More" });
	});

	test("a container refuses options that belong to another one", () => {
		// @ts-expect-error only grid carries a column count
		stack(children, { columns: 2 });
		// @ts-expect-error only row carries an alignment
		grid(children, { align: "center" });
		// @ts-expect-error a card has no tab items
		card(children, { tabs: [] });
	});
});

describe("text and data builders", () => {
	test("single-node builders stamp their type and defaults", () => {
		expect(separator()).toEqual({ type: "separator" });
		expect(heading("Title")).toEqual({ type: "heading", text: "Title", level: 2 });
		expect(heading("Subtitle", 3)).toEqual({ type: "heading", text: "Subtitle", level: 3 });
		expect(text("Note")).toEqual({ type: "text", text: "Note", variant: "default" });
		expect(text("Quiet", "muted")).toEqual({ type: "text", text: "Quiet", variant: "muted" });
		expect(code("const a = 1;")).toEqual({ type: "code", text: "const a = 1;" });
	});

	test("tabs keep their labelled items", () => {
		const items = [
			{ label: "General", children: [text("General settings")] },
			{ label: "Advanced", icon: "wrench", children: [] },
		];
		expect(tabs(items)).toEqual({ type: "tabs", tabs: items });
	});

	test("badge and alert spread their options", () => {
		expect(badge("New")).toEqual({ type: "badge", text: "New" });
		expect(badge("Failed", { variant: "destructive", icon: "x" })).toEqual({
			type: "badge",
			text: "Failed",
			variant: "destructive",
			icon: "x",
		});
		expect(alert()).toEqual({ type: "alert" });
		expect(alert({ title: "Heads up", description: "It failed", variant: "destructive" })).toEqual({
			type: "alert",
			title: "Heads up",
			description: "It failed",
			variant: "destructive",
		});
	});

	test("data display builders keep their source, columns and items", () => {
		expect(stats([{ label: "Total", value: "3" }])).toEqual({ type: "stats", items: [{ label: "Total", value: "3" }] });
		const columns = [
			{ label: "Name", value: "row.name" },
			{ label: "State", value: "row.state", variant: "badge" as const },
		];
		expect(table({ source: "data.items", columns })).toEqual({ type: "table", source: "data.items", columns });
		expect(list({ source: "data.items", empty: "Nothing yet", item: [text("Line")] })).toEqual({
			type: "list",
			source: "data.items",
			empty: "Nothing yet",
			item: [text("Line")],
		});
	});

	test("control-flow and embed builders nest their content", () => {
		const item = [text("Row")];
		expect(foreach("data.items", item)).toEqual({ type: "foreach", source: "data.items", item });
		expect(embed("https://example.test/embed/{{data.id}}")).toEqual({ type: "embed", src: "https://example.test/embed/{{data.id}}" });
		expect(embed("https://example.test/embed", { title: "Trailer", aspect: "square" })).toEqual({
			type: "embed",
			src: "https://example.test/embed",
			title: "Trailer",
			aspect: "square",
		});
		const condition = { left: "data.total", op: "gt" as const, right: 0 };
		expect(when(condition, item)).toEqual({ type: "if", condition, content: item });
		expect(when(condition, item, [text("Empty")])).toEqual({ type: "if", condition, content: item, otherwise: [text("Empty")] });
	});

	test("defineSchema returns the surface it was given", () => {
		const surface = { body: [text("Hi")] };
		expect(defineSchema(surface)).toBe(surface);
	});
});

describe("button builder", () => {
	test("keeps the label, action and optional presentation", () => {
		expect(button("Reload", { type: "refresh" })).toEqual({ type: "button", label: "Reload", action: { type: "refresh" } });
		expect(button("Submit", { type: "submit", path: "/reports" }, { variant: "outline" })).toEqual({
			type: "button",
			label: "Submit",
			action: { type: "submit", path: "/reports" },
			variant: "outline",
		});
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
