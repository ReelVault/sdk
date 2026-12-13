import type { FieldsQuery, SelectFields } from "@sdk/common/contract/fields";
import type { ProfileAvatarResponse, SwitchProfileResponse } from "@sdk/common/operation-results";
import type { PaginatedResponse, PaginationQuery } from "@sdk/common/contract/pagination";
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

export class ProfilesClient extends BaseResource {
	getAll<F extends string>(
		query?: PaginationQuery & FieldsQuery<F> & ProfileFilters & ProfileSorting,
	): Promise<PaginatedResponse<SelectFields<ProfileWithPin, F>>> {
		return this._get("/me/profiles", { query });
	}

	create<F extends string>(body: CreateProfile, query?: FieldsQuery<F>): Promise<SelectFields<ProfileWithPin, F>> {
		return this._post("/me/profiles", { body, query });
	}

	getById<F extends string>(id: string, query?: ProfileByIdQuery<F>): Promise<SelectFields<ProfileByIdResponse, F>> {
		return this._get(`/me/profiles/${this.segment(id)}`, { query });
	}

	update<F extends string>(id: string, body: UpdateProfile, query?: FieldsQuery<F>): Promise<SelectFields<ProfileWithPin, F>> {
		return this._patch(`/me/profiles/${this.segment(id)}`, { body, query });
	}

	delete(id: string): Promise<void> {
		return this._delete<void>(`/me/profiles/${this.segment(id)}`);
	}

	/** Policies the administrator defined; a profile without a policy may assign one to any profile of its account. */
	listPolicies(): Promise<ProfilePolicy[]> {
		return this._get("/profile-policies");
	}

	/** `unlockToken` is sent only to native shells (`x-client-shell: native`), which cannot keep the unlock cookie. */
	switch(body: SwitchProfile): Promise<SwitchProfileResponse> {
		return this._patch("/me/sessions/current", { body });
	}

	getPreferences(id: string): Promise<ProfilePreferences> {
		return this._get(`/me/profiles/${this.segment(id)}/preferences`);
	}

	updatePreferences(id: string, body: UpdateProfilePreferences): Promise<ProfilePreferences> {
		return this._patch(`/me/profiles/${this.segment(id)}/preferences`, { body });
	}

	getPreferenceDefaults(): Promise<ProfilePreferenceDefaults> {
		return this._get("/preferences/defaults");
	}

	resetPreferences(id: string): Promise<ProfilePreferences> {
		return this._delete(`/me/profiles/${this.segment(id)}/preferences`);
	}

	/** Replaces this profile's preference overrides with a copy of another profile's (same account). */
	copyPreferences(id: string, sourceProfileId: string): Promise<ProfilePreferences> {
		return this._post(`/me/profiles/${this.segment(id)}/preferences/copy`, { body: { sourceProfileId } });
	}

	uploadAvatar(id: string, file: Blob): Promise<ProfileAvatarResponse> {
		const body = new FormData();
		body.set("file", file, "avatar.upload");

		return this._put(`/me/profiles/${this.segment(id)}/avatar`, { body, skipRetry: true });
	}
}
