import { describe, expect, test } from "bun:test";
import type { PluginAccessContext } from "./access";
import { createPluginEventPayload, type PluginEventInput, type PluginEventName } from "./events";
import type { PluginManifest } from "./manifest";
import type { PluginHost, PluginPlaybackAuthorization, PluginPlaybackAuthorizationContext } from "./types";
import { PLUGIN_CAPABILITIES, PLUGIN_CAPABILITY_SET, type PluginCapabilityName } from "./vocabulary";

// Type probes are checked by `bun run check-types`; the expected literals catch
// a probe that silently stops discriminating between the accepted and rejected shape.
type IsAssignable<T, U> = [T] extends [U] ? true : false;

const occurred = new Date("2026-11-28T12:00:00.000Z");

describe("playback lifecycle events", () => {
	test("pause, resume and completion keep the session and media file identifiers", () => {
		const events: PluginEventName[] = ["playback.paused", "playback.resumed", "playback.completed"];

		const paused = createPluginEventPayload<"playback.paused">(
			{
				sessionId: "session-42",
				mediaFileId: "media-file-7",
				profileId: "profile-3",
				userId: "user-9",
				position: 123.5,
				isAutomated: true,
				correlationId: "corr-pause",
			},
			occurred,
		);
		const resumed = createPluginEventPayload<"playback.resumed">(
			{ sessionId: "session-42", mediaFileId: "media-file-7", isAutomated: false, correlationId: "corr-resume" },
			occurred,
		);
		const completed = createPluginEventPayload<"playback.completed">(
			{ sessionId: "session-42", mediaFileId: "media-file-7", position: 150, correlationId: "corr-complete" },
			occurred,
		);

		expect(events).toEqual(["playback.paused", "playback.resumed", "playback.completed"]);
		expect(paused).toMatchObject({
			payloadVersion: 1,
			occurredAt: "2026-11-28T12:00:00.000Z",
			correlationId: "corr-pause",
			sessionId: "session-42",
			mediaFileId: "media-file-7",
			profileId: "profile-3",
			userId: "user-9",
			position: 123.5,
			isAutomated: true,
		});
		expect(resumed).toMatchObject({
			sessionId: "session-42",
			mediaFileId: "media-file-7",
			isAutomated: false,
			correlationId: "corr-resume",
		});
		expect(completed).toMatchObject({
			sessionId: "session-42",
			mediaFileId: "media-file-7",
			position: 150,
			correlationId: "corr-complete",
		});
	});

	test("a manual transition omits isAutomated instead of sending a false flag", () => {
		const payload = createPluginEventPayload<"playback.resumed">(
			{ sessionId: "session-43", mediaFileId: "media-file-8", correlationId: "corr-manual" },
			occurred,
		);

		expect(payload.isAutomated).toBeUndefined();
	});

	test("a lifecycle event needs the session and file ids", () => {
		type PauseInput = PluginEventInput<"playback.paused">;
		const withIds: IsAssignable<{ sessionId: string; mediaFileId: string }, PauseInput> = true;
		const withoutIds: IsAssignable<{ isAutomated: boolean }, PauseInput> = false;
		const wrongFlag: IsAssignable<{ sessionId: string; mediaFileId: string; isAutomated: "yes" }, PauseInput> = false;

		expect([withIds, withoutIds, wrongFlag]).toEqual([true, false, false]);
	});
});

describe("playback authorization capability", () => {
	const authorization: PluginPlaybackAuthorization = {
		authorize: async (context) => ({
			allowed: context.userId === "user-9",
			code: context.userId === "user-9" ? undefined : "playback.user_denied",
		}),
		terminate: async (sessionId, reason) => sessionId === "session-42" && reason === "policy-denied",
	};

	test("a host may declare the capability and call both methods", async () => {
		const host: Pick<PluginHost, "playback"> = { playback: authorization };
		const context: PluginPlaybackAuthorizationContext = {
			sessionId: "session-42",
			mediaFileId: "media-file-7",
			profileId: "profile-3",
			userId: "user-9",
		};

		expect(await host.playback?.authorize(context)).toEqual({ allowed: true, code: undefined });
		expect(await host.playback?.terminate("session-42", "policy-denied")).toBe(true);
	});

	test("a host without the capability keeps its existing shape", () => {
		const legacyHost: Pick<PluginHost, "playback"> = {};
		const partial: IsAssignable<object, NonNullable<PluginHost["playback"]>> = false;
		const missingProfile: IsAssignable<Omit<PluginPlaybackAuthorizationContext, "profileId">, PluginPlaybackAuthorizationContext> = false;

		expect(legacyHost.playback).toBeUndefined();
		expect([partial, missingProfile]).toEqual([false, false]);
	});

	test("the manifest advertises playbackAuthorize as a known capability", () => {
		const manifest = {
			id: "org.example.playback",
			name: "Playback policy",
			version: "1.0.0",
			entry: "./index.ts",
			capabilities: ["playbackAuthorize"],
		} satisfies PluginManifest;
		const unknownCapability: IsAssignable<"playback.authorize", PluginCapabilityName> = false;

		expect(manifest.capabilities).toEqual(["playbackAuthorize"]);
		expect(PLUGIN_CAPABILITIES).toContain("playbackAuthorize");
		expect(PLUGIN_CAPABILITY_SET.has("playbackAuthorize")).toBe(true);
		expect(unknownCapability).toBe(false);
	});
});

describe("plugin access resources", () => {
	test("policies accept stream, download and subtitle resources", () => {
		const contexts = [
			{ userId: "user-9", profileId: "profile-3", resource: "stream", action: "play", mediaFileId: "media-file-7" },
			{ userId: "user-9", profileId: "profile-3", resource: "download", action: "play", mediaFileId: "media-file-7" },
			{ userId: "user-9", resource: "subtitle", action: "play", mediaFileId: "media-file-7" },
		] satisfies PluginAccessContext[];
		const unknownResource: IsAssignable<"metadata", PluginAccessContext["resource"]> = false;

		expect(contexts.map((context) => context.resource)).toEqual(["stream", "download", "subtitle"]);
		expect(unknownResource).toBe(false);
	});
});
