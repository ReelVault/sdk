import { describe, expect, test } from "bun:test";

import type { LoginResponse, PluginAuthBeginChallenge } from "../../common/auth";
import { BASE_URL, recordingClient } from "../../tests/helpers/recording-client";

describe("plugin auth client", () => {
	test("beginPluginAuth POSTs the begin body to the provider begin route and returns the redirect challenge", async () => {
		const challenge: PluginAuthBeginChallenge = {
			type: "redirect",
			url: "https://idp.example/authorize?state=s-1",
			state: "s-1",
			expiresIn: 600,
		};
		const { client, sent } = recordingClient(challenge);

		const result = await client.auth.beginPluginAuth("oidc/1", { methodId: "oidc-redirect" });

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/providers/oidc%2F1/begin`, body: { methodId: "oidc-redirect" } }]);
		expect(result).toEqual(challenge);
	});

	test("beginPluginAuth sends a redirectUri when the caller supplies one", async () => {
		const { client, sent } = recordingClient({
			type: "device",
			deviceCode: "dc-1",
			verificationUrl: "https://idp.example/device",
			expiresIn: 900,
			userCode: "WDJB-MJHT",
			interval: 5,
		});

		const result = await client.auth.beginPluginAuth("oidc", {
			methodId: "device",
			redirectUri: "https://app.example/auth/complete",
		});

		expect(sent).toEqual([
			{
				method: "POST",
				url: `${BASE_URL}/auth/providers/oidc/begin`,
				body: { methodId: "device", redirectUri: "https://app.example/auth/complete" },
			},
		]);
		expect(result).toEqual({
			type: "device",
			deviceCode: "dc-1",
			verificationUrl: "https://idp.example/device",
			expiresIn: 900,
			userCode: "WDJB-MJHT",
			interval: 5,
		});
	});

	test("completePluginAuth POSTs the completion body to the provider complete route and returns the login response", async () => {
		const login: LoginResponse = {
			token: "t-1",
			user: {
				id: "u-1",
				name: "Ada",
				email: "ada@example.com",
				emailVerified: true,
				image: null,
				role: "user",
				twoFactorEnabled: false,
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			},
			redirect: false,
		};
		const { client, sent } = recordingClient(login);
		const body = { methodId: "oidc-redirect", state: "s-1", code: "code-1", params: { session_state: "opaque" } };

		const result = await client.auth.completePluginAuth("oidc/1", body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/providers/oidc%2F1/complete`, body }]);
		expect(result).toEqual(login);
	});
});

describe("auth client", () => {
	test("register POSTs the registration body to the register route", async () => {
		const { client, sent } = recordingClient();
		const body = { email: "ada@example.com", password: "correct-horse-battery", username: "ada" };

		await client.auth.register(body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/register`, body }]);
	});

	test("login POSTs the credentials to the login route", async () => {
		const { client, sent } = recordingClient();
		const body = { email: "ada@example.com", password: "correct-horse-battery" };

		await client.auth.login(body);

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/login`, body }]);
	});

	test("logout POSTs with no body to the logout route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.logout();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/logout`, body: undefined }]);
	});

	test("initiateQuickConnect POSTs with no body to the initiate route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.initiateQuickConnect();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/quick-connect/initiate`, body: undefined }]);
	});

	test("checkQuickConnect POSTs the secret in the body to the check route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.checkQuickConnect("quick-secret-1");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/quick-connect/check`, body: { secret: "quick-secret-1" } }]);
	});

	test("authorizeQuickConnect POSTs the code in the body to the authorize route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.authorizeQuickConnect("KMNP-QRST");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/quick-connect/authorize`, body: { code: "KMNP-QRST" } }]);
	});

	test("getQuickConnectRequest POSTs the code in the body, not the URL, to the request route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.getQuickConnectRequest("KMNP-QRST");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/quick-connect/request`, body: { code: "KMNP-QRST" } }]);
	});

	test("generateQuickConnect POSTs with no body to the generate route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.generateQuickConnect();

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/quick-connect/generate`, body: undefined }]);
	});

	test("redeemQuickConnect POSTs the code in the body to the redeem route", async () => {
		const { client, sent } = recordingClient();

		await client.auth.redeemQuickConnect("KMNP-QRST");

		expect(sent).toEqual([{ method: "POST", url: `${BASE_URL}/auth/quick-connect/redeem`, body: { code: "KMNP-QRST" } }]);
	});
});
