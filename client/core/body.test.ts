import { describe, expect, test } from "bun:test";

import { serializeBody, shouldSetJsonContentType } from "./body";

describe("serializeBody", () => {
	test("passes binary views and streams through unchanged instead of JSON-stringifying them", () => {
		const bytes = new Uint8Array([1, 2, 3]);
		const view = new DataView(new ArrayBuffer(4));
		const stream = new ReadableStream<Uint8Array>();

		expect(serializeBody(bytes)).toBe(bytes);
		expect(serializeBody(view)).toBe(view);
		expect(serializeBody(stream)).toBe(stream);
		expect(shouldSetJsonContentType(bytes)).toBe(false);
		expect(shouldSetJsonContentType(stream)).toBe(false);
	});

	test("still serializes plain values as JSON and passes strings through", () => {
		expect(serializeBody({ title: "Dune" })).toBe('{"title":"Dune"}');
		expect(serializeBody("raw")).toBe("raw");
		expect(shouldSetJsonContentType(serializeBody({ title: "Dune" }))).toBe(true);
	});
});
