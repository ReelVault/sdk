import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import type { ServerCapabilities } from "../capabilities";
import {
	ActionDecisionSchema,
	MeNavigationSchema,
	type MePermissions,
	MePermissionsSchema,
	PermissionSchema,
	ResourceActionsSchema,
	ServerInfoSchema,
	SetupStateSchema,
} from "./actions";
import { API_CONTRACT_VERSION } from "./version";

/** Server-owned permissions, action decisions and the server state resources. */

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// Compile-time pin: capabilities are the named server flags, so an unknown future key is not part of the type.
const capabilitiesTypeChecks: Equal<MePermissions["capabilities"], ServerCapabilities> = true;
const capabilityKeyChecks: Equal<keyof MePermissions["capabilities"], "trickplay" | "downloads" | "cast" | "discovery"> = true;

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
	"playlists.manage.own",
];

describe("permissions", () => {
	test("the documented permission strings are accepted", () => {
		for (const permission of allPermissions) expect(Value.Check(PermissionSchema, permission)).toBe(true);
	});

	test("an unknown or newly invented permission is refused", () => {
		expect(Value.Check(PermissionSchema, "admin.all")).toBe(false);
		expect(Value.Check(PermissionSchema, "watchlist.manage.own")).toBe(false);
	});
});

describe("action decisions", () => {
	test("an allowed decision carries only the verdict; a refused one carries a code", () => {
		expect(Value.Check(ActionDecisionSchema, { allowed: true })).toBe(true);
		expect(Value.Check(ActionDecisionSchema, { allowed: false, code: "playback.blocked" })).toBe(true);
		expect(Value.Check(ActionDecisionSchema, { allowed: false, code: "playback.blocked", params: { streamId: "s-1" } })).toBe(true);
		// The code field is the ErrorCode wire schema: a newer server's uncatalogued code still validates.
		expect(Value.Check(ActionDecisionSchema, { allowed: false, code: "playback.unknown" })).toBe(true);
	});

	test("a missing verdict or a refusal without a code is refused", () => {
		expect(Value.Check(ActionDecisionSchema, { code: "playback.blocked" })).toBe(false);
		expect(Value.Check(ActionDecisionSchema, { allowed: false })).toBe(false);
		expect(Value.Check(ActionDecisionSchema, { allowed: "false" })).toBe(false);
	});
});

describe("resource actions", () => {
	test("every offered action is a decision and unoffered actions are omitted", () => {
		const actions = {
			play: { allowed: false, code: "playback.blocked" },
			download: { allowed: true },
			edit: { allowed: true },
			delete: { allowed: false, code: "metadata.active_streams" },
			refresh: { allowed: true },
			identify: { allowed: true },
			manage: { allowed: true },
			install: { allowed: true },
			cancel: { allowed: false, code: "playback.blocked" },
			rollback: { allowed: true },
		};

		expect(Value.Check(ResourceActionsSchema, {})).toBe(true);
		expect(Value.Check(ResourceActionsSchema, actions)).toBe(true);
		expect(Value.Check(ResourceActionsSchema, { play: { allowed: true }, download: { allowed: "yes" } })).toBe(false);
	});
});

describe("server state resources", () => {
	const server = {
		version: API_CONTRACT_VERSION,
		apiContractVersion: API_CONTRACT_VERSION,
		minWebVersion: API_CONTRACT_VERSION,
		status: "ok",
	};
	const navigation = { admin: ["dashboard"], user: ["home"], hidden: [], pluginPages: [] };

	test("the server core carries version, contract, oldest answered contract and status; capabilities only on include", () => {
		const { apiContractVersion: _omitted, ...withoutVersion } = server;

		expect(Value.Check(ServerInfoSchema, server)).toBe(true);
		expect(
			Value.Check(ServerInfoSchema, { ...server, capabilities: { downloads: true, trickplay: false, cast: false, discovery: true } }),
		).toBe(true);
		expect(Value.Check(ServerInfoSchema, withoutVersion)).toBe(false);
	});

	test("setup state names the screen to open next", () => {
		expect(Value.Check(SetupStateSchema, { required: false, tokenRequired: false, next: "login" })).toBe(true);
		expect(Value.Check(SetupStateSchema, { required: false, tokenRequired: false, next: "/library" })).toBe(false);
		expect(
			Value.Check(SetupStateSchema, { required: true, tokenRequired: false, next: "setup", lanAddresses: ["http://192.168.1.2:3030"] }),
		).toBe(true);
	});

	test("permissions are the server-owned union and capabilities are the named server flags", () => {
		const capabilities = { trickplay: true, downloads: true, cast: false, discovery: true };
		const permissions = { permissions: allPermissions, capabilities, profileSelectionRequired: false };

		expect(Value.Check(MePermissionsSchema, permissions)).toBe(true);
		expect(Value.Check(MePermissionsSchema, { ...permissions, permissions: ["admin.all"] })).toBe(false);
		expect(
			Value.Check(MePermissionsSchema, {
				...permissions,
				capabilities: { trickplay: true, downloads: "yes", cast: false, discovery: true },
			}),
		).toBe(false);
		expect(Value.Check(MePermissionsSchema, { ...permissions, capabilities: { trickplay: true, downloads: true, cast: false } })).toBe(
			false,
		);
		expect(Value.Check(MePermissionsSchema, { ...permissions, capabilities: { ...capabilities, futureFlag: true } })).toBe(true);
		expect(capabilitiesTypeChecks).toBe(true);
		expect(capabilityKeyChecks).toBe(true);
	});

	test("navigation needs every list", () => {
		const { hidden: _hidden, ...withoutHidden } = navigation;

		expect(Value.Check(MeNavigationSchema, navigation)).toBe(true);
		expect(Value.Check(MeNavigationSchema, withoutHidden)).toBe(false);
	});
});
