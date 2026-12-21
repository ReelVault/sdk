import type { PluginHttpStream } from "../plugin/http";
import type { PluginTestHostRouteResponse } from "./types";

/** Consumes a plugin HTTP stream and decodes its bytes as text. */
export async function readStream(stream: PluginHttpStream): Promise<string> {
	const decoder = new TextDecoder();
	let text = "";
	if ("getReader" in stream) {
		const reader = stream.getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			text += decoder.decode(value, { stream: true });
		}
	} else {
		for await (const chunk of stream) text += decoder.decode(chunk, { stream: true });
	}

	return text + decoder.decode();
}

/** Reads the stream from a `callRoute` result; returns an empty string when there is none. */
export function readRouteStream(result: PluginTestHostRouteResponse): Promise<string> {
	if (result.stream === undefined) return Promise.resolve("");
	return readStream(result.stream);
}
