import { describe, expect, test } from "bun:test";

import { BaseResource } from "./core/base-resource";
import { ReelVaultClient } from "./index";
import { AdminClient } from "./resources/admin";
import { AdminApiKeysClient } from "./resources/admin/api-keys";
import { AdminDatabaseClient } from "./resources/admin/database";
import { AdminLogsClient } from "./resources/admin/logs";
import { AdminPluginUploadClient } from "./resources/admin/plugin-upload";
import { AdminPluginsClient } from "./resources/admin/plugins";
import { AdminSettingsClient } from "./resources/admin/settings";
import { AdminSidecarsClient } from "./resources/admin/sidecars";
import { AdminUsersClient } from "./resources/admin/users";
import { AdminWorkersClient } from "./resources/admin/workers";

/**
 * The client surface shape: admin is grouped (no flat forwarders on
 * `AdminClient`) and every public resource method starts with one verb from
 * the closed vocabulary — `list`/`get`/`create`/`update`/`delete`,
 * `bulk<Verb>`, or one of the action verbs below. A new method whose verb is
 * not in this list fails here on purpose: extend the vocabulary consciously.
 * The collector also sees methods defined by a getter or an arrow-function
 * field, not only prototype methods.
 *
 * The root client is deliberately outside the resource vocabulary: its own
 * methods are pinned by name in the root test below — `setAccessToken` and
 * `getAccessToken` (the token accessors; `set` would fail the resource ban
 * on `set<Verb>`) plus the private `createResource` — and so are arrow
 * function or accessor fields living on the root instance itself, so a new
 * root method must be added to that pin consciously. `BaseResource.prototype`
 * is pinned exactly too, so a helper added to the shared base cannot escape
 * the guard silently. Widening the vocabulary check to the root is a
 * separate, deliberate decision, not an accident of coverage.
 */

const CRUD_VERBS = new Set(["list", "get", "create", "update", "delete"]);

/** Action verbs beyond CRUD, including the health probes (`live`/`ready`) and bulk-only verbs. */
const ACTION_VERBS = new Set([
	"add",
	"approve",
	"authorize",
	"begin",
	"block",
	"browse",
	"call",
	"cancel",
	"change",
	"check",
	"clear",
	"complete",
	"confirm",
	"copy",
	"disable",
	"dispatch",
	"download",
	"enable",
	"export",
	"generate",
	"ignore",
	"import",
	"initiate",
	"install",
	"keep",
	"link",
	"live",
	"login",
	"logout",
	"lookup",
	"mark",
	"match",
	"merge",
	"migrate",
	"move",
	"optimize",
	"pin",
	"preview",
	"purge",
	"queue",
	"rate",
	"ready",
	"reassign",
	"rebuild",
	"redeem",
	"refresh",
	"regenerate",
	"register",
	"release",
	"reload",
	"rematch",
	"reorder",
	"reset",
	"restore",
	"resume",
	"retry",
	"revoke",
	"rollback",
	"rotate",
	"run",
	"save",
	"scan",
	"seek",
	"select",
	"send",
	"split",
	"start",
	"switch",
	"sync",
	"terminate",
	"test",
	"transfer",
	"uninstall",
	"unpin",
	"upload",
	"validate",
	"verify",
]);

/** Legacy verb forms that must not come back, whatever verb they start with. */
const FORBIDDEN_NAMES: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
	{ pattern: /^getAll/, reason: "collections are `list`" },
	{ pattern: /ById/, reason: "a by-id read is `get`" },
	{ pattern: /^getPage/, reason: "a paged read is `list`" },
	{ pattern: /^getStatus$/, reason: "a by-id read is `get` (downloads: `getDownloadStatus`)" },
	{ pattern: /^remove/, reason: "deletion is `delete`" },
	{ pattern: /Many$/, reason: "bulk deletion is `bulkDelete`" },
	{ pattern: /Bulk$/, reason: "bulk methods start with `bulk<Verb>`" },
	{ pattern: /^bulk$/, reason: "one named method per bulk route, never `bulk({ action })`" },
	{ pattern: /^set[A-Z]/, reason: "replacement is `update` (or a named bulk method)" },
];

/** `installAll`/`previewInstallAll` name the `all` install target, not a bulk-by-implication. */
const ALL_SUFFIX_ALLOWED = new Set(["installAll", "previewInstallAll"]);

function wordsOf(name: string): string[] {
	return name.replace(/([a-z0-9])([A-Z])/g, "$1/$2").split("/");
}

function surfaceClient(): ReelVaultClient {
	return new ReelVaultClient({
		baseUrl: "http://reelvault.test",
		fetcher: async () => new Response("{}"),
	});
}

function isMethodDescriptor(descriptor: PropertyDescriptor | undefined): boolean {
	return typeof descriptor?.value === "function" || typeof descriptor?.get === "function";
}

/** Method-valued entries defined on the object itself: arrow-function fields and accessor properties. */
function ownMethodNames(value: object): string[] {
	const names: string[] = [];
	for (const name of Object.getOwnPropertyNames(value)) {
		if (name === "constructor") continue;
		if (isMethodDescriptor(Reflect.getOwnPropertyDescriptor(value, name))) names.push(name);
	}

	return names.toSorted();
}

/**
 * Every public method of every resource client reachable from the root, as
 * dotted paths: prototype methods, methods defined by a getter, and
 * arrow-function fields (own function-valued properties). The root client's
 * own methods are not collected — they are pinned by name instead (see the
 * file header).
 */
function collectSurfaceMethods(client: ReelVaultClient): string[] {
	const found: string[] = [];
	const seen = new Set<object>();

	const visit = (value: unknown, path: string): void => {
		if (typeof value !== "object" || value === null || seen.has(value)) return;
		seen.add(value);

		if (value instanceof BaseResource) {
			const recordMethod = (name: string): void => {
				const methodPath = path === "" ? name : `${path}.${name}`;
				if (!found.includes(methodPath)) found.push(methodPath);
			};

			let proto: object | null = Object.getPrototypeOf(value);
			while (proto !== null && proto !== BaseResource.prototype && proto !== Object.prototype) {
				for (const name of Object.getOwnPropertyNames(proto)) {
					if (name === "constructor") continue;
					if (isMethodDescriptor(Reflect.getOwnPropertyDescriptor(proto, name))) recordMethod(name);
				}
				proto = Object.getPrototypeOf(proto);
			}

			for (const name of Object.getOwnPropertyNames(value)) {
				if (isMethodDescriptor(Reflect.getOwnPropertyDescriptor(value, name))) recordMethod(name);
			}
		}

		for (const [key, child] of Object.entries(value)) {
			visit(child, path === "" ? key : `${path}.${key}`);
		}
	};

	visit(client, "");

	return found.toSorted();
}

describe("admin grouping", () => {
	test("admin exposes each sub-client as a public group", () => {
		const client = surfaceClient();

		expect(client.admin.settings).toBeInstanceOf(AdminSettingsClient);
		expect(client.admin.workers).toBeInstanceOf(AdminWorkersClient);
		expect(client.admin.users).toBeInstanceOf(AdminUsersClient);
		expect(client.admin.plugins).toBeInstanceOf(AdminPluginsClient);
		expect(client.admin.logs).toBeInstanceOf(AdminLogsClient);
		expect(client.admin.database).toBeInstanceOf(AdminDatabaseClient);
		expect(client.admin.apiKeys).toBeInstanceOf(AdminApiKeysClient);
		expect(client.admin.sidecars).toBeInstanceOf(AdminSidecarsClient);
		expect(client.admin.pluginUpload).toBeInstanceOf(AdminPluginUploadClient);
	});

	test("AdminClient declares no forwarding methods of its own", () => {
		expect(Object.getOwnPropertyNames(AdminClient.prototype)).toEqual(["constructor"]);

		const client = surfaceClient();
		for (const legacy of ["getUsers", "getUser", "createUser", "getPlugins", "getLogs", "getSystemSettings"]) {
			expect(legacy in client.admin).toBe(false);
		}
	});
});

describe("client verb vocabulary", () => {
	test("every public resource method uses a vocabulary verb and no legacy form", () => {
		const methods = collectSurfaceMethods(surfaceClient());

		// The sweep must actually reach the resources, including the admin groups.
		expect(methods).toContain("admin.users.list");
		expect(methods).toContain("admin.workers.listJobs");
		expect(methods).toContain("admin.logs.list");
		expect(methods).toContain("downloads.getDownloadStatus");
		expect(methods.length).toBeGreaterThan(300);

		const offenders: string[] = [];
		for (const path of methods) {
			const name = path.split(".").pop() ?? path;
			const words = wordsOf(name);
			const first = (words[0] ?? "").toLowerCase();

			for (const { pattern, reason } of FORBIDDEN_NAMES) {
				if (pattern.test(name)) offenders.push(`${path}: ${reason}`);
			}
			if (name.endsWith("All") && !name.startsWith("bulk") && !ALL_SUFFIX_ALLOWED.has(name)) {
				offenders.push(`${path}: bulk-by-implication is \`bulk<Verb>\``);
			}

			if (first === "bulk") {
				const second = (words[1] ?? "").toLowerCase();
				if (!(CRUD_VERBS.has(second) || ACTION_VERBS.has(second))) {
					offenders.push(`${path}: bulk needs a verb after it`);
				}
			} else if (!(CRUD_VERBS.has(first) || ACTION_VERBS.has(first))) {
				offenders.push(`${path}: verb \`${first}\` is not in the vocabulary`);
			}
		}

		expect(offenders).toEqual([]);
	});

	test("the root client's own methods are pinned outside the resource vocabulary", () => {
		const client = surfaceClient();

		// `setAccessToken` would fail the `set<Verb>` ban and `createResource` is
		// private; both are consciously out of scope (see the file header). A new
		// root method must amend this pin on purpose.
		expect(Object.getOwnPropertyNames(ReelVaultClient.prototype)).toEqual([
			"constructor",
			"setAccessToken",
			"getAccessToken",
			"createResource",
		]);
		// Arrow-function and accessor fields live on the instance, not the
		// prototype, so pin them too instead of letting them escape the check.
		expect(ownMethodNames(client)).toEqual([]);
	});

	test("the root pin sees an arrow-function field and a getter on the root instance", () => {
		const client = surfaceClient();
		Object.defineProperty(client, "listArrowProbe", { value: () => undefined });
		Object.defineProperty(client, "getGetterProbe", { get: () => () => undefined });

		expect(ownMethodNames(client)).toEqual(["getGetterProbe", "listArrowProbe"]);
	});

	test("BaseResource.prototype is pinned exactly", () => {
		expect(Object.getOwnPropertyNames(BaseResource.prototype)).toEqual([
			"constructor",
			"apiUrl",
			"urlForValidation",
			"resendAfterUnauthorized",
			"segment",
			"mergeCallHeaders",
			"resolveTransportOptions",
			"rejectOnInvalid",
			"request",
			"_get",
			"_post",
			"_put",
			"_patch",
			"_delete",
			"send",
			"sendValidated",
			"_requestRaw",
		]);
	});

	test("the collector also sees a method defined by a getter and an arrow-function field", () => {
		const client = surfaceClient();
		Object.defineProperty(client.metadata, "getGetterProbe", { get: () => () => undefined });
		Object.defineProperty(client.metadata, "listArrowProbe", { value: () => undefined });

		const methods = collectSurfaceMethods(client);

		expect(methods).toContain("metadata.getGetterProbe");
		expect(methods).toContain("metadata.listArrowProbe");
	});

	test("route-selecting bulk and watch-state calls are named methods", () => {
		const client = surfaceClient();

		expect(typeof client.downloads.bulkCancel).toBe("function");
		expect(typeof client.downloads.bulkRetry).toBe("function");
		expect(typeof client.downloads.bulkDelete).toBe("function");
		expect(typeof client.me.bulkCreateWatchedHistory).toBe("function");
		expect(typeof client.me.bulkDeleteWatchedHistory).toBe("function");
		expect(typeof client.libraries.get).toBe("function");
		expect(typeof client.libraries.getWithSiblings).toBe("function");
	});
});
