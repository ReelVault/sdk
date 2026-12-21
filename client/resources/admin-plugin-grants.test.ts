import { expect, test } from "bun:test";

import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

const grant = {
	pluginId: "org.example.grants",
	apiVersion: 2,
	capabilities: ["eventHandler"],
	permissions: [{ name: "eventHandler", reason: "observe library events" }],
	currentHash: "abc123",
	status: "consent_required",
	grant: null,
	actions: {
		approve: { allowed: true },
		revoke: { allowed: false, code: "plugin.consent_not_granted" },
	},
};

test("the admin grant methods use the consent endpoints and return the server view", async () => {
	const { client, sent } = recordingClient(grant);

	const view = await client.admin.plugins.getGrant(grant.pluginId);
	const approved = await client.admin.plugins.approveGrant(grant.pluginId, { capabilities: ["eventHandler"] });
	const revoked = await client.admin.plugins.revokeGrant(grant.pluginId);

	expect(sent).toEqual([
		{ method: "GET", url: `${BASE_URL}/admin/plugins/${grant.pluginId}/grant`, body: undefined },
		{
			method: "PUT",
			url: `${BASE_URL}/admin/plugins/${grant.pluginId}/grant`,
			body: { capabilities: ["eventHandler"] },
		},
		{ method: "DELETE", url: `${BASE_URL}/admin/plugins/${grant.pluginId}/grant`, body: undefined },
	]);
	expect(view.status).toBe("consent_required");
	expect(view.permissions[0]?.reason).toBe("observe library events");
	expect(approved.actions.approve.allowed).toBe(true);
	expect(revoked.actions.revoke).toEqual({ allowed: false, code: "plugin.consent_not_granted" });
});

test("approving without a body grants every declared capability", async () => {
	const { client, sent } = recordingClient(grant);

	await client.admin.plugins.approveGrant(grant.pluginId);

	expect(sent[0]?.body).toEqual({});
});
