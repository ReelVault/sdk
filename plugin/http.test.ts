import { describe, expect, test } from "bun:test";
import type { PluginHttpStream } from "./http";
import { sse } from "./http";
import { PLUGIN_CAPABILITIES } from "./vocabulary";

async function readStream(stream: PluginHttpStream | undefined): Promise<string> {
	if (!(stream instanceof ReadableStream)) throw new Error("The SSE response has no readable stream");

	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let text = "";
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		text += decoder.decode(value);
	}

	return text;
}

describe("plugin HTTP helpers", () => {
	test("sse emits one data frame per event with the event-stream content type", async () => {
		const response = sse(
			(async function* () {
				for (const event of [
					{ token: "a", done: false },
					{ token: "b", done: true },
				]) {
					yield await Promise.resolve(event);
				}
			})(),
			{ headers: { "x-source": "plugin" } },
		);

		expect(response.status).toBe(200);
		expect(response.headers).toEqual({ "x-source": "plugin", "content-type": "text/event-stream" });
		expect(await readStream(response.stream)).toBe('data: {"token":"a","done":false}\n\ndata: {"token":"b","done":true}\n\n');
	});

	test("a public route capability is part of the shared vocabulary", () => {
		expect(PLUGIN_CAPABILITIES).toContain("httpPublicRoute");
	});
});
