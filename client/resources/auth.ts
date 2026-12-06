import type {
	ActiveSessionsResponse,
	ChangePasswordRequest,
	ChangePasswordResponse,
	LoginRequest,
	LoginResponse,
	LogoutResponse,
	QuickConnectCheckResponse,
	QuickConnectGenerateResponse,
	QuickConnectInitiateResponse,
	QuickConnectRequestResponse,
	RegisterRequest,
	RegisterResponse,
	TwoFactorBackupCodesStatus,
	TwoFactorDisableResponse,
	TwoFactorSignInResponse,
} from "@sdk/common";

import type { PaginationQuery } from "@sdk/common/pagination";
import { BaseResource } from "../core/base-resource";

/** A sign-in provider contributed by an enabled plugin, for the public login page. */
export interface PluginLoginProvider {
	id: string;
	displayName: string;
}

export interface PluginLoginBody {
	username: string;
	password: string;
}

export class AuthClient extends BaseResource {
	listSessions(query?: PaginationQuery): Promise<ActiveSessionsResponse> {
		return this._get("/auth/sessions", { query });
	}

	revokeSession(sessionId: string): Promise<{ success: boolean }> {
		return this._delete(`/auth/sessions/${sessionId}`);
	}

	revokeOtherSessions(): Promise<{ success: boolean }> {
		return this._delete("/auth/sessions");
	}

	register(body: RegisterRequest): Promise<RegisterResponse> {
		return this._post("/auth/register", { body });
	}

	login(body: LoginRequest): Promise<LoginResponse> {
		return this._post(`/auth/login`, { body });
	}

	logout(): Promise<LogoutResponse> {
		return this._post(`/auth/logout`, { body: undefined });
	}

	/** Revokes every other session and keeps the current one signed in. */
	changePassword(body: ChangePasswordRequest): Promise<ChangePasswordResponse> {
		return this._post("/auth/change-password", { body });
	}

	// Two-factor authentication (proxied to better-auth under /v1/auth/two-factor).
	enableTwoFactor(password: string): Promise<{ totpURI: string; backupCodes: string[] }> {
		return this._post("/auth/two-factor/enable", { body: { password } });
	}

	disableTwoFactor(password: string): Promise<TwoFactorDisableResponse> {
		return this._post("/auth/two-factor/disable", { body: { password } });
	}

	verifyTotp(code: string): Promise<TwoFactorSignInResponse> {
		return this._post("/auth/two-factor/verify-totp", { body: { code } });
	}

	verifyBackupCode(code: string): Promise<TwoFactorSignInResponse> {
		return this._post("/auth/two-factor/verify-backup-code", { body: { code } });
	}

	generateBackupCodes(password: string): Promise<{ backupCodes: string[] }> {
		return this._post("/auth/two-factor/generate-backup-codes", { body: { password } });
	}

	/** How many backup codes the signed-in account can still use. The codes themselves are never returned. */
	getBackupCodesStatus(): Promise<TwoFactorBackupCodesStatus> {
		return this._get("/auth/two-factor/backup-codes");
	}

	// Quick Connect / Quick Login
	quickConnectInitiate(): Promise<QuickConnectInitiateResponse> {
		return this._post("/auth/quick-connect/initiate", { body: undefined });
	}

	quickConnectCheck(secret: string): Promise<QuickConnectCheckResponse> {
		return this._post("/auth/quick-connect/check", { body: { secret } });
	}

	quickConnectAuthorize(code: string): Promise<{ success: boolean }> {
		return this._post("/auth/quick-connect/authorize", {
			body: { code },
		});
	}

	/** The request a device started with this code, including the device that initiated it. Read it before authorizing the code. The code travels in the body, not the URL. */
	getQuickConnectRequest(code: string): Promise<QuickConnectRequestResponse> {
		return this._post("/auth/quick-connect/request", {
			body: { code },
		});
	}

	quickConnectGenerate(): Promise<QuickConnectGenerateResponse> {
		return this._post("/auth/quick-connect/generate", { body: undefined });
	}

	quickConnectRedeem(code: string): Promise<LoginResponse> {
		return this._post("/auth/quick-connect/redeem", {
			body: { code },
		});
	}

	// Plugin-provided authentication
	/** Public list: only providers whose plugin is enabled are returned. */
	getPluginProviders(): Promise<PluginLoginProvider[]> {
		return this._get("/auth/plugin-providers");
	}

	/** Signs in through an enabled plugin provider, reusing the core login response shape. */
	pluginLogin(providerId: string, body: PluginLoginBody): Promise<LoginResponse> {
		return this._post(`/auth/plugin/${encodeURIComponent(providerId)}/login`, { body });
	}
}
