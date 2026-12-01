import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import type { ProfilePreferences } from "../profile-preferences.types";
import { ActionDecisionSchema, BootstrapResponseSchema, PermissionSchema, ResourceActionsSchema } from "./actions";

/** Server-owned permissions, action decisions and the public bootstrap payload. */

const allPermissions = [
	"admin.access",
	"library.manage",
	"metadata.edit",
	"metadata.delete",
	"metadata.refresh",
	"media.manage",
	"user.manage",
	"plugin.manage",
	"server.update",
	"settings.manage",
	"audit.read",
	"download.manage",
	"playback.play",
	"watchlist.manage.own",
];

const user = {
	id: "user-1",
	name: "Ann",
	email: "ann@example.com",
	emailVerified: true,
	image: null,
	role: "user",
	twoFactorEnabled: false,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

const profile = {
	id: "profile-1",
	userId: "user-1",
	name: "Ann",
	avatarUrl: null,
	policyId: null,
	policy: { id: null, name: null, rules: { "playback.block": false } },
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

const anonymous = {
	server: {
		version: "1.3.2",
		apiContractVersion: "1.4.0",
		minWebVersion: "1.4.0",
		status: "ok",
		capabilities: { trickplay: true, downloads: false },
	},
	setup: { required: false, tokenRequired: false, next: "/library" },
	session: null,
	navigation: { admin: [], user: ["/home"], hidden: [], pluginPages: [] },
	preferences: null,
};

describe("permissions", () => {
	test("the documented permission strings are accepted", () => {
		for (const permission of allPermissions) expect(Value.Check(PermissionSchema, permission)).toBe(true);
	});

	test("an unknown or newly invented permission is refused", () => {
		expect(Value.Check(PermissionSchema, "admin.all")).toBe(false);
		expect(Value.Check(PermissionSchema, "watchlist.manage")).toBe(false);
	});
});

describe("action decisions", () => {
	test("a decision carries a boolean and an optional reason", () => {
		expect(Value.Check(ActionDecisionSchema, { allowed: true })).toBe(true);
		expect(Value.Check(ActionDecisionSchema, { allowed: false, reason: "playback.blocked" })).toBe(true);
	});

	test("a missing verdict or a string verdict is refused", () => {
		expect(Value.Check(ActionDecisionSchema, { reason: "playback.blocked" })).toBe(false);
		expect(Value.Check(ActionDecisionSchema, { allowed: "false" })).toBe(false);
	});
});

describe("resource actions", () => {
	test("every offered action is a decision and unoffered actions are omitted", () => {
		const actions = {
			play: { allowed: false, reason: "playback.blocked" },
			download: { allowed: true },
			edit: { allowed: true },
			delete: { allowed: false },
			refresh: { allowed: true },
			identify: { allowed: true },
			manage: { allowed: true },
			install: { allowed: true },
			cancel: { allowed: false },
			rollback: { allowed: true },
		};

		expect(Value.Check(ResourceActionsSchema, {})).toBe(true);
		expect(Value.Check(ResourceActionsSchema, actions)).toBe(true);
		expect(Value.Check(ResourceActionsSchema, { play: { allowed: true }, download: { allowed: "yes" } })).toBe(false);
	});
});

describe("bootstrap response", () => {
	test("an anonymous server reports setup, navigation and capabilities", () => {
		expect(Value.Check(BootstrapResponseSchema, anonymous)).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, session: { user } })).toBe(false);
	});

	test("the contract version, setup token flag and navigation pages are required", () => {
		const { apiContractVersion: _omitted, ...withoutVersion } = anonymous.server;

		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, server: withoutVersion })).toBe(false);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, setup: { required: false, next: "/library" } })).toBe(false);
		const { hidden: _hidden, ...withoutHidden } = anonymous.navigation;
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, navigation: withoutHidden })).toBe(false);
	});

	test("a signed-in session carries the server-owned permissions and capabilities", () => {
		const session = {
			user,
			profile: null,
			permissions: allPermissions,
			capabilities: { downloads: true, trickplay: false },
			profileSelectionRequired: true,
		};

		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, session })).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, session: { ...session, profile } })).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, session: { ...session, permissions: ["admin.all"] } })).toBe(false);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, session: { ...session, capabilities: { downloads: "yes" } } })).toBe(false);
	});

	test("effective preferences are the stored profile preferences, or null", () => {
		const effective: ProfilePreferences = {
			profileId: "profile-1",
			language: "en",
			theme: "system",
			autoplay: true,
			autoSkipIntro: true,
			autoSkipCredits: true,
			autoSkipRecap: true,
			audioLanguage: null,
			audioLanguageMode: "pinned",
			subtitleLanguage: "en",
			subtitleFallbackLanguages: null,
			subtitlesEnabled: true,
			forcedSubtitlesOnly: false,
			autoForcedSubtitles: true,
			preferHearingImpaired: false,
			continueWatchingMinutes: 30,
			resumeRewindSeconds: 5,
			watchlistAutoRemoveWatched: false,
			hideRatingOverlay: false,
			hdrMode: "auto",
			maxStreamingBitrateKbps: 0,
			mutedNotificationTypes: "",
			hiddenPages: "",
			subtitleSize: "normal",
			subtitlePosition: "bottom",
			subtitleColor: "white",
			subtitleBackground: "semi",
		};

		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, preferences: { effective } })).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, preferences: { effective: {} } })).toBe(false);
	});

	test("an announcement is additive: omitted or null when none, valid when published", () => {
		const announcement = {
			id: "announcement-1",
			title: "Scheduled maintenance",
			message: "ReelVault will be unavailable between 02:00 and 03:00 UTC.",
			level: "warning",
			active: true,
			updatedAt: "2026-11-29T09:00:00.000Z",
		};

		expect(Value.Check(BootstrapResponseSchema, anonymous)).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, announcement: null })).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, announcement })).toBe(true);
		expect(Value.Check(BootstrapResponseSchema, { ...anonymous, announcement: { ...announcement, level: "notice" } })).toBe(false);
	});
});
