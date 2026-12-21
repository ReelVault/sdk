import { describe, expect, test } from "bun:test";

import type { IsAssignable } from "../tests/helpers/is-assignable";
import type { PluginAccessContext } from "./access";
import { PLUGIN_EVENT_NAMES, type PluginEventInput, type PluginEventName } from "./events";
import type {
	DownloadQueueCandidate,
	LibraryCreationCandidate,
	NotificationCreationCandidate,
	PluginHooks,
	PluginLoginMethod,
	PluginStreamMode,
	StreamInitCandidate,
	UserCreationCandidate,
	UserDeletionCandidate,
	UserLoginCandidate,
	UserRegistrationCandidate,
} from "./hooks";
import { PluginHookRejection } from "./hooks";

// Type probes are checked by `bun run check-types`; the expected literals catch
// a probe that silently stops discriminating between the accepted and rejected shape.
const _hookProbes: [
	IsAssignable<{ email: string; name: string; ip: null; headers: Record<string, string> }, UserRegistrationCandidate>,
	IsAssignable<{ email: string; name: string; ip: null }, UserRegistrationCandidate>,
	IsAssignable<{ userId: string; email: string; ip: string | null; method: "plugin" }, UserLoginCandidate>,
	IsAssignable<PluginLoginMethod, "password" | "quick-connect" | "api-key" | "plugin">,
	IsAssignable<"sso", PluginLoginMethod>,
	IsAssignable<"direct-stream", PluginStreamMode>,
	IsAssignable<"remux", PluginStreamMode>,
	IsAssignable<
		{ profileId: string; mediaFileId: string; mode: "transcode"; maxBitrate: null; audioStreamIndex: number; subtitleId: null },
		StreamInitCandidate
	>,
	IsAssignable<"admin", UserCreationCandidate["role"]>,
	IsAssignable<"owner", UserCreationCandidate["role"]>,
	IsAssignable<{ profileId: string; mediaFileId: string; quality: string }, DownloadQueueCandidate>,
	IsAssignable<
		{ userId: null; profileId: null; type: string; title: string; message: null; data: null; skip: true },
		NotificationCreationCandidate
	>,
	IsAssignable<{ name: string; type: "local_videos"; paths: string[] }, LibraryCreationCandidate>,
	IsAssignable<{ name: string; type: "music"; paths: string[] }, LibraryCreationCandidate>,
	IsAssignable<"beforeUserRegister", keyof PluginHooks>,
	IsAssignable<"beforeUserDelete", keyof PluginHooks>,
	IsAssignable<"beforeWhatever", keyof PluginHooks>,
	IsAssignable<
		{ userId: string; email: string; name: string; role: "admin"; profiles: Array<{ id: string; name: string }> },
		UserDeletionCandidate
	>,
	IsAssignable<{ userId: string; email: string; name: string; role: "owner"; profiles: [] }, UserDeletionCandidate>,
	IsAssignable<{ userId: string; method: "plugin" }, PluginEventInput<"user.logged-in">>,
	IsAssignable<{ userId: string; method: "sso" }, PluginEventInput<"user.logged-in">>,
	IsAssignable<{ profileId: string; playlistId: string; metadataIds: string[]; action: "cleared" }, PluginEventInput<"playlist.changed">>,
	IsAssignable<{ profileId: string; playlistId: string; metadataIds: string[]; action: "moved" }, PluginEventInput<"playlist.changed">>,
	IsAssignable<{ mediaFileId: string; fromMetadataId: null; toMetadataId: string }, PluginEventInput<"media.file.reassigned">>,
	IsAssignable<{ userId: string; resource: "download"; action: "download" }, PluginAccessContext>,
	IsAssignable<{ userId: string; resource: "subtitle"; action: "read" }, PluginAccessContext>,
	IsAssignable<{ userId: string; resource: "subtitle"; action: "write" }, PluginAccessContext>,
] = [
	true, // registration candidate with headers
	false, // registration candidate without headers
	true, // login candidate, plugin method
	true, // login methods are exactly the four listed
	false, // "sso" is not a login method
	true, // direct-stream
	false, // remux is not a stream mode
	true, // stream init candidate
	true, // admin role
	false, // owner role
	true, // download queue candidate
	true, // notification candidate that mutes itself
	true, // library of a local_videos type
	false, // library of an unknown type
	true, // hook name
	true, // deletion hook name
	false, // unknown hook name
	true, // deletion candidate of an admin with a profile
	false, // "owner" is not an account role
	true, // user.logged-in with plugin method
	false, // user.logged-in with unknown method
	true, // playlist cleared
	false, // playlist moved is not an action
	true, // reassigned file with no previous title
	true, // download access
	true, // subtitle read access
	false, // subtitle write access
];

describe("plugin event names for the new extension points", () => {
	test("the exact-name list includes the user, profile, playback, download, playlist, library and media events", () => {
		const added: PluginEventName[] = [
			"user.registered",
			"user.logged-in",
			"user.logged-out",
			"user.password-changed",
			"user.two-factor-changed",
			"user.created",
			"user.updated",
			"user.deleted",
			"user.banned",
			"profile.created",
			"profile.deleted",
			"profile.switched",
			"playback.seeked",
			"playback.paused",
			"playback.resumed",
			"playback.completed",
			"download.completed",
			"download.failed",
			"playlist.changed",
			"rating.changed",
			"library.created",
			"library.deleted",
			"settings.updated",
			"media.file.reassigned",
			"media.file.deleted",
		];

		for (const name of added) expect(PLUGIN_EVENT_NAMES).toContain(name);
		expect(new Set(PLUGIN_EVENT_NAMES).size).toBe(PLUGIN_EVENT_NAMES.length);
	});
});

describe("hook rejections", () => {
	test("a rejection serializes its name and message for structured loggers", () => {
		const error = new PluginHookRejection("quota reached");

		expect(error.toJSON()).toEqual({ name: "PluginHookRejection", message: "quota reached" });
		expect(JSON.stringify(error)).toBe('{"name":"PluginHookRejection","message":"quota reached"}');
	});
});
