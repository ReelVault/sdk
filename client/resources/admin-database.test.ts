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

			await client.admin.restoreDatabase(fileName, { force, pathRemap });

			expect(sent).toHaveLength(1);
			expect(sent[0]?.method).toBe("POST");
			expect(sent[0]?.url).toBe(`${BASE_URL}/admin/database/restore`);
			expect(sent[0]?.body).toEqual({ fileName, force, pathRemap, dryRun: false });
		},
		{ runs: 100, seed: 0x52455354 },
	);
});

test("an omitted path remap is not sent", async () => {
	const { client, sent } = recordingClient();

	await client.admin.restoreDatabase("backup.sqlite");

	expect(sent[0]?.body).toEqual({ fileName: "backup.sqlite", dryRun: false });
});
