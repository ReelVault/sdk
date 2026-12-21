import { expect, test } from "bun:test";

import { checkPropertyAsync, custom } from "../../tests/helpers/property.helper";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

test("restoring a backup forwards the file name, the force flag and every path remap", async () => {
	const REMAP_CHARS = "abc/._- 0123";

	await checkPropertyAsync(
		custom((random) => {
			const text = () =>
				Array.from({ length: 1 + Math.floor(random() * 10) }, () => REMAP_CHARS[Math.floor(random() * REMAP_CHARS.length)] ?? "a").join("");
			const pathRemap = Array.from({ length: Math.floor(random() * 4) }, () => ({ from: text(), to: text() }));

			return { fileName: `backup-${Math.floor(random() * 1000)}.sqlite`, force: random() < 0.5, pathRemap };
		}),
		async ({ fileName, force, pathRemap }) => {
			const { client, sent } = recordingClient();

			await client.admin.database.restore(fileName, { force, pathRemap });

			expect(sent).toHaveLength(1);
			expect(sent[0]?.method).toBe("POST");
			expect(sent[0]?.url).toBe(`${BASE_URL}/admin/database/restore`);
			expect(sent[0]?.body).toEqual({ fileName, force, pathRemap, dryRun: false });
		},
		{ runs: 100, seed: 0x52455354 },
	);
});

test("backup list, create and upload return the manifest status", async () => {
	const backup = {
		fileName: "backup-1.sqlite",
		filePath: "/backups/backup-1.sqlite",
		sizeBytes: 4096,
		createdAt: "2026-01-01T00:00:00.000Z",
		manifestStatus: "valid" as const,
	};

	const listed = recordingClient([backup]);
	const backups = await listed.client.admin.database.listBackups();

	expect(backups).toEqual([backup]);
	expect(backups[0]?.manifestStatus).toBe("valid");

	const created = recordingClient(backup);
	const createdBackup = await created.client.admin.database.createBackup();

	expect(created.sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/database/backups`, body: undefined }]);
	expect(createdBackup.manifestStatus).toBe("valid");

	const uploaded = recordingClient(backup);
	const uploadedBackup = await uploaded.client.admin.database.uploadBackup(new Blob(["sqlite"]));

	expect(uploaded.sent[0]?.method).toBe("POST");
	expect(uploaded.sent[0]?.url).toBe(`${BASE_URL}/admin/database/backups`);
	expect(uploadedBackup.manifestStatus).toBe("valid");
});

test("an omitted path remap is not sent", async () => {
	const { client, sent } = recordingClient();

	await client.admin.database.restore("backup.sqlite");

	expect(sent[0]?.body).toEqual({ fileName: "backup.sqlite", dryRun: false });
});

test("the database integrity and migration status are read from their routes", async () => {
	const { client, sent } = recordingClient();

	await client.admin.database.getIntegrity();
	await client.admin.database.getMigrations();

	expect(sent).toEqual([
		{ method: "GET", url: `${BASE_URL}/admin/database/integrity`, body: undefined },
		{ method: "GET", url: `${BASE_URL}/admin/database/migrations`, body: undefined },
	]);
});

test("database optimization posts without a body", async () => {
	const { client, sent } = recordingClient();

	await client.admin.database.optimize();

	expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/admin/database/optimize`, body: undefined }]);
});

test("a backup is deleted from its encoded route", async () => {
	const { client, sent } = recordingClient();

	await client.admin.database.deleteBackup("backups/backup-1.sqlite");

	expect(sent).toEqual([{ method: "DELETE", url: `${BASE_URL}/admin/database/backups/backups%2Fbackup-1.sqlite`, body: undefined }]);
});

test("a backup download uses the raw transport on its encoded route", async () => {
	const { client, sent } = recordingClient();

	const response = await client.admin.database.downloadBackup("backups/backup-1.sqlite");

	expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/database/backups/backups%2Fbackup-1.sqlite`, body: undefined }]);
	expect(response).toBeInstanceOf(Response);
});

test("the backup targets are listed from their route", async () => {
	const { client, sent } = recordingClient();

	await client.admin.database.listBackupTargets();

	expect(sent).toEqual([{ method: "GET", url: `${BASE_URL}/admin/backup-targets`, body: undefined }]);
});
