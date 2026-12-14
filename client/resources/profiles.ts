import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { Page } from "@sdk/common/contract/page";
import type { PaginationQuery } from "@sdk/common/contract/pagination";
import type { ProfileAvatarResponse, SwitchProfileResponse } from "@sdk/common/operation-results";
import type {
	CreateProfile,
	ProfileByIdQuery,
	ProfileByIdResponse,
	ProfileFilters,
	ProfileSorting,
	ProfileWithPin,
	SwitchProfile,
	UpdateProfile,
} from "@sdk/common/profile.types";
import type { ProfilePolicy } from "@sdk/common/profile-policy.types";
import type { ProfilePreferenceDefaults, ProfilePreferences, UpdateProfilePreferences } from "@sdk/common/profile-preferences.types";
import { BaseResource } from "../core/base-resource";
import type { RequestOptions } from "../core/types";

export class ProfilesClient extends BaseResource {
	getAll<F extends string>(
		query?: PaginationQuery & FieldsQuery<F> & ProfileFilters & ProfileSorting,
		requestOptions?: RequestOptions,
	): Promise<Page<SelectFields<ProfileWithPin, F>>> {
		return this._get("/me/profiles", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	create<F extends string>(
		body: CreateProfile,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<ProfileWithPin, F>> {
		return this._post("/me/profiles", {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getById<F extends string>(id: string, query?: ProfileByIdQuery<F>, requestOptions?: RequestOptions): Promise<ProfileByIdResponse<F>> {
		return this._get<ProfileByIdResponse<F>>(`/me/profiles/${this.segment(id)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update<F extends string>(
		id: string,
		body: UpdateProfile,
		query?: FieldsQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<ProfileWithPin, F>> {
		return this._patch(`/me/profiles/${this.segment(id)}`, {
			body,
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	delete(id: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/me/profiles/${this.segment(id)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Policies the administrator defined; a profile without a policy may assign one to any profile of its account. */
	listPolicies(requestOptions?: RequestOptions): Promise<ProfilePolicy[]> {
		return this._get("/profile-policies", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** `unlockToken` is sent only to native shells (`x-client-shell: native`), which cannot keep the unlock cookie. */
	switch(body: SwitchProfile, requestOptions?: RequestOptions): Promise<SwitchProfileResponse> {
		return this._patch("/me/sessions/current", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPreferences(id: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._get(`/me/profiles/${this.segment(id)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updatePreferences(id: string, body: UpdateProfilePreferences, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._patch(`/me/profiles/${this.segment(id)}/preferences`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getPreferenceDefaults(requestOptions?: RequestOptions): Promise<ProfilePreferenceDefaults> {
		return this._get("/preferences/defaults", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	resetPreferences(id: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._delete(`/me/profiles/${this.segment(id)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Replaces this profile's preference overrides with a copy of another profile's (same account). */
	copyPreferences(id: string, sourceProfileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._post(`/me/profiles/${this.segment(id)}/preferences/copy`, {
			body: { sourceProfileId },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	uploadAvatar(id: string, file: Blob, requestOptions?: RequestOptions): Promise<ProfileAvatarResponse> {
		const body = new FormData();
		body.set("file", file, "avatar.upload");

		return this._put(`/me/profiles/${this.segment(id)}/avatar`, {
			body,
			skipRetry: true,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
