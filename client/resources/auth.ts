import type { SuccessResponse } from "@sdk/common/api";
import type {
	LoginRequest,
	LoginResponse,
	LogoutResponse,
	PluginAuthBeginChallenge,
	PluginAuthBeginRequest,
	PluginAuthCompleteRequest,
	PluginLoginBody,
	PluginLoginProvider,
	QuickConnectCheckResponse,
	QuickConnectGenerateResponse,
	QuickConnectInitiateResponse,
	QuickConnectRequestResponse,
	RegisterRequest,
	RegisterResponse,
	TwoFactorSignInResponse,
	TwoFactorVerifyRequest,
} from "@sdk/common/auth";

import { BaseResource } from "../core/base-resource";

export class AuthClient extends BaseResource {
	register(body: RegisterRequest): Promise<RegisterResponse> {
		return this._post("/auth/register", { body });
	}

	login(body: LoginRequest): Promise<LoginResponse> {
		return this._post(`/auth/login`, { body });
	}

	logout(): Promise<LogoutResponse> {
		return this._post(`/auth/logout`, { body: undefined });
	}

	/** Completes a sign-in that answered with a two-factor challenge. */
	verifyTwoFactor(body: TwoFactorVerifyRequest): Promise<TwoFactorSignInResponse> {
		return this._post("/auth/two-factor/verify", { body });
	}

	// Quick Connect / Quick Login
	quickConnectInitiate(): Promise<QuickConnectInitiateResponse> {
		return this._post("/auth/quick-connect/initiate", { body: undefined });
	}

	quickConnectCheck(secret: string): Promise<QuickConnectCheckResponse> {
		return this._post("/auth/quick-connect/check", { body: { secret } });
	}

	quickConnectAuthorize(code: string): Promise<SuccessResponse> {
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
		return this._get("/auth/providers");
	}

	/** Signs in through an enabled plugin provider, reusing the core login response shape. */
	pluginLogin(providerId: string, body: PluginLoginBody): Promise<LoginResponse> {
		return this._post(`/auth/providers/${encodeURIComponent(providerId)}/login`, { body });
	}

	/** Starts a redirect/device flow through a plugin provider; continue with the returned challenge. */
	beginPluginAuth(providerId: string, body: PluginAuthBeginRequest): Promise<PluginAuthBeginChallenge> {
		return this._post(`/auth/providers/${encodeURIComponent(providerId)}/begin`, { body });
	}

	/** Finishes a redirect/device flow started with `beginPluginAuth` and returns the session like `pluginLogin`. */
	completePluginAuth(providerId: string, body: PluginAuthCompleteRequest): Promise<LoginResponse> {
		return this._post(`/auth/providers/${encodeURIComponent(providerId)}/complete`, { body });
	}
}
