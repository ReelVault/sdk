import { describe, expect, test } from "bun:test";

import { parseDownloadFilename } from "./content";

/**
 * The server escapes a quote and a backslash in the quoted filename form, so
 * the parser must read quoted-pairs back and must not split on a `;` that
 * sits inside the quotes.
 */
describe("parseDownloadFilename", () => {
	test("a semicolon inside the quoted filename is part of the name", () => {
		expect(parseDownloadFilename('attachment; filename="a;b.vtt"')).toBe("a;b.vtt");
	});

	test("an escaped quote inside the quoted filename is read as a quote", () => {
		expect(parseDownloadFilename('attachment; filename="a\\"b.vtt"')).toBe('a"b.vtt');
	});

	test("an escaped backslash inside the quoted filename is read as one backslash", () => {
		expect(parseDownloadFilename(String.raw`attachment; filename="a\\b.vtt"`)).toBe(String.raw`a\b.vtt`);
	});

	test("a quote, a semicolon and a backslash together survive the round trip", () => {
		expect(parseDownloadFilename(String.raw`attachment; filename="a\"b;c\\d.json"`)).toBe('a"b;c\\d.json');
	});

	test("the RFC 5987 filename still wins over a quoted one carrying a semicolon", () => {
		expect(parseDownloadFilename(`attachment; filename="a;b.json"; filename*=UTF-8''history%20export.json`)).toBe("history export.json");
	});

	test("an unquoted filename and a missing header behave as before", () => {
		expect(parseDownloadFilename("attachment; filename=plain.json")).toBe("plain.json");
		expect(parseDownloadFilename("attachment")).toBeUndefined();
		expect(parseDownloadFilename(null)).toBeUndefined();
	});
});
