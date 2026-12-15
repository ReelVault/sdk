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
import type { RequestOptions } from "../core/types";

export class AuthClient extends BaseResource {
	register(body: RegisterRequest, requestOptions?: RequestOptions): Promise<RegisterResponse> {
		return this._post("/auth/register", {
			body,
			requestOptions,
		});
	}

	login(body: LoginRequest, requestOptions?: RequestOptions): Promise<LoginResponse> {
		return this._post(`/auth/login`, {
			body,
			requestOptions,
		});
	}

	logout(requestOptions?: RequestOptions): Promise<LogoutResponse> {
		return this._post(`/auth/logout`, {
			body: undefined,
			requestOptions,
		});
	}

	/** Completes a sign-in that answered with a two-factor challenge. */
	verifyTwoFactor(body: TwoFactorVerifyRequest, requestOptions?: RequestOptions): Promise<TwoFactorSignInResponse> {
		return this._post("/auth/two-factor/verify", {
			body,
			requestOptions,
		});
	}

	// Quick Connect / Quick Login
	initiateQuickConnect(requestOptions?: RequestOptions): Promise<QuickConnectInitiateResponse> {
		return this._post("/auth/quick-connect/initiate", {
			body: undefined,
			requestOptions,
		});
	}

	checkQuickConnect(secret: string, requestOptions?: RequestOptions): Promise<QuickConnectCheckResponse> {
		return this._post("/auth/quick-connect/check", {
			body: { secret },
			requestOptions,
		});
	}

	authorizeQuickConnect(code: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._post("/auth/quick-connect/authorize", {
			body: { code },
			requestOptions,
		});
	}

	/** The request a device started with this code, including the device that initiated it. Read it before authorizing the code. The code travels in the body, not the URL. */
	getQuickConnectRequest(code: string, requestOptions?: RequestOptions): Promise<QuickConnectRequestResponse> {
		return this._post("/auth/quick-connect/request", {
			body: { code },
			requestOptions,
		});
	}

	generateQuickConnect(requestOptions?: RequestOptions): Promise<QuickConnectGenerateResponse> {
		return this._post("/auth/quick-connect/generate", {
			body: undefined,
			requestOptions,
		});
	}

	redeemQuickConnect(code: string, requestOptions?: RequestOptions): Promise<LoginResponse> {
		return this._post("/auth/quick-connect/redeem", {
			body: { code },
			requestOptions,
		});
	}

	// Plugin-provided authentication
	/** Public list: only providers whose plugin is enabled are returned. */
	listPluginProviders(requestOptions?: RequestOptions): Promise<PluginLoginProvider[]> {
		return this._get("/auth/providers", {
			requestOptions,
		});
	}

	/** Signs in through an enabled plugin provider, reusing the core login response shape. */
	loginWithPluginProvider(providerId: string, body: PluginLoginBody, requestOptions?: RequestOptions): Promise<LoginResponse> {
		return this._post(`/auth/providers/${this.segment(providerId)}/login`, {
			body,
			requestOptions,
		});
	}

	/** Starts a redirect/device flow through a plugin provider; continue with the returned challenge. */
	beginPluginAuth(providerId: string, body: PluginAuthBeginRequest, requestOptions?: RequestOptions): Promise<PluginAuthBeginChallenge> {
		return this._post(`/auth/providers/${this.segment(providerId)}/begin`, {
			body,
			requestOptions,
		});
	}

	/** Finishes a redirect/device flow started with `beginPluginAuth` and returns the session like `loginWithPluginProvider`. */
	completePluginAuth(providerId: string, body: PluginAuthCompleteRequest, requestOptions?: RequestOptions): Promise<LoginResponse> {
		return this._post(`/auth/providers/${this.segment(providerId)}/complete`, {
			body,
			requestOptions,
		});
	}
}
