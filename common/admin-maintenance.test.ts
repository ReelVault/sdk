import { describe, expect, test } from "bun:test";

import { Value } from "@sinclair/typebox/value";

import {
	AdminUpdateHistoryEntrySchema,
	AdminUpdateHistoryPageSchema,
	AdminUpdateInstallAllPlanSchema,
	AdminUpdateInstallAllPreviewResponseSchema,
	MaintenancePreviewPlanSchema,
	MaintenancePreviewResponseSchema,
	UpdateActionPlanSchema,
} from "./admin";
import { IncompatibleRollbackPluginSchema } from "./admin-maintenance";

const expiresAt = "2026-12-19T10:02:00.000Z";
const confirmToken = "token-1";
const operationId = "op-1";

const installPlan = {
	action: "update-install",
	target: "server",
	installType: "archive",
	fromVersion: "1.6.0",
	targetVersion: "1.7.0",
	assetName: "ReelVault-Server-1.7.0-linux-x64.tar.gz",
	assetSize: 2048,
	checksum: null,
	force: false,
	activeStreams: 0,
};

const rollbackPlan = {
	...installPlan,
	action: "update-rollback",
	targetVersion: "1.6.0",
	assetName: null,
	assetSize: null,
	backupFileName: "pre-update.sqlite",
	previousApiContractVersion: "1.6.0",
	previousSchemaVersion: "1.6.0_release",
	incompatiblePlugins: [{ id: "org.example.plugin", minServerVersion: "1.7.0" }],
};

const installAllPlan = {
	components: {
		server: { fromVersion: "1.6.0", toVersion: "1.7.0" },
		web: { fromVersion: null, toVersion: "1.7.0" },
	},
	apiContractVersion: "1.7.0",
	activeStreams: 0,
	force: false,
};

describe("update action plan", () => {
	test("an install plan needs no rollback fields and a rollback plan carries the optional linked facts", () => {
		expect(Value.Check(UpdateActionPlanSchema, installPlan)).toBe(true);
		expect(Value.Check(UpdateActionPlanSchema, rollbackPlan)).toBe(true);
		expect(Value.Check(MaintenancePreviewResponseSchema, { plan: rollbackPlan, confirmToken, expiresAt, operationId })).toBe(true);
	});

	test("rollback fields accept null and stay optional because install plans omit them", () => {
		const nullable = {
			...rollbackPlan,
			backupFileName: null,
			previousApiContractVersion: null,
			previousSchemaVersion: null,
			incompatiblePlugins: [],
		};
		expect(Value.Check(UpdateActionPlanSchema, nullable)).toBe(true);

		const {
			backupFileName: _backup,
			previousApiContractVersion: _contract,
			previousSchemaVersion: _schema,
			incompatiblePlugins: _plugins,
			...withoutRollbackFields
		} = rollbackPlan;
		expect(Value.Check(UpdateActionPlanSchema, withoutRollbackFields)).toBe(true);
	});

	test("an incompatible plugin entry requires an id and minServerVersion", () => {
		expect(Value.Check(IncompatibleRollbackPluginSchema, { id: "org.example", minServerVersion: "1.7.0" })).toBe(true);
		expect(Value.Check(IncompatibleRollbackPluginSchema, { id: "org.example" })).toBe(false);
		expect(Value.Check(UpdateActionPlanSchema, { ...rollbackPlan, incompatiblePlugins: [{ id: "org.example" }] })).toBe(false);
	});
});

describe("maintenance preview plan", () => {
	test("accepts a settings plan and an update plan under the same response", () => {
		const settingsPlan = { kind: "import", items: [], changed: 0, invalid: 0, restartRequired: false };

		expect(Value.Check(MaintenancePreviewPlanSchema, settingsPlan)).toBe(true);
		expect(Value.Check(MaintenancePreviewPlanSchema, installPlan)).toBe(true);
		expect(Value.Check(MaintenancePreviewResponseSchema, { plan: settingsPlan, confirmToken, expiresAt, operationId })).toBe(true);
		expect(Value.Check(MaintenancePreviewPlanSchema, { action: "update-install" })).toBe(false);
	});

	test("accepts the combined install plan under the base and specific preview responses", () => {
		const preview = { plan: installAllPlan, confirmToken, expiresAt, operationId };

		expect(Value.Check(AdminUpdateInstallAllPlanSchema, installAllPlan)).toBe(true);
		expect(Value.Check(MaintenancePreviewPlanSchema, installAllPlan)).toBe(true);
		expect(Value.Check(MaintenancePreviewResponseSchema, preview)).toBe(true);
		expect(Value.Check(AdminUpdateInstallAllPreviewResponseSchema, preview)).toBe(true);
		expect(
			Value.Check(MaintenancePreviewResponseSchema, {
				...preview,
				plan: { ...installAllPlan, components: { server: installAllPlan.components.server } },
			}),
		).toBe(false);
	});
});

describe("update history entry", () => {
	const entry = {
		id: "run-1",
		action: "install",
		target: "server",
		status: "succeeded",
		fromVersion: "1.6.0",
		toVersion: "1.7.0",
		errorMessage: null,
		actorUserId: "admin-1",
		startedAt: "2026-12-19T10:00:00.000Z",
		finishedAt: "2026-12-19T10:01:00.000Z",
	};

	test("backupFileName is optional and nullable", () => {
		expect(Value.Check(AdminUpdateHistoryEntrySchema, entry)).toBe(true);
		expect(Value.Check(AdminUpdateHistoryEntrySchema, { ...entry, backupFileName: null })).toBe(true);
		expect(Value.Check(AdminUpdateHistoryEntrySchema, { ...entry, backupFileName: "pre-update.sqlite" })).toBe(true);
		expect(Value.Check(AdminUpdateHistoryEntrySchema, { ...entry, backupFileName: 1 })).toBe(false);
	});

	test("a history page carries the backup field on each entry", () => {
		const page = {
			page: 1,
			limit: 20,
			total: 1,
			totalPages: 1,
			hasMore: false,
			data: [{ ...entry, backupFileName: "pre-update.sqlite" }],
		};
		expect(Value.Check(AdminUpdateHistoryPageSchema, page)).toBe(true);
	});
});
