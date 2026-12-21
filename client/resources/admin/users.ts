import type {
	AdminCreateUser,
	AdminCreateUserProfile,
	AdminSetUserPassword,
	AdminUpdateUser,
	AdminUpdateUserProfile,
	AdminUser,
	AdminUserProfile,
	AdminUserSessionsPage,
	AdminUsersPage,
	RegistrationInvite,
	RegistrationInvitesPage,
	RevokeUsersSessions,
	RevokeUsersSessionsResult,
} from "@sdk/common/admin";
import type { AdminEndedLiveSessionsResponse, AdminLiveActivityResponse, BulkTerminateSessions } from "@sdk/common/admin-live-activity";
import type {
	SeriesProgressTransferBody,
	SeriesProgressTransferPreview,
	SeriesProgressTransferResult,
} from "@sdk/common/admin-progress-transfer";
import type { AdminUsersQuery } from "@sdk/common/admin-queries";
import type { BulkResult } from "@sdk/common/contract/bulk";
import type { DeleteProfilePolicyResponse } from "@sdk/common/operation-results";
import type {
	ContentRatingCatalog,
	CreateProfilePolicy,
	ProfilePolicy,
	ProfilePolicyRuleDefinition,
	ProfilePolicyTemplate,
	UpdateProfilePolicy,
} from "@sdk/common/profile-policy.types";
import type { ProfilePreferences, UpdateProfilePreferences } from "@sdk/common/profile-preferences.types";
import type { UserByIdQuery, UserByIdResponse } from "@sdk/common/user.types";

import { BaseResource } from "../../core/base-resource";
import type { RequestOptions } from "../../core/types";

export class AdminUsersClient extends BaseResource {
	list<F extends string = string>(query?: AdminUsersQuery<F>, requestOptions?: RequestOptions): Promise<AdminUsersPage<F>> {
		return this._get<AdminUsersPage<F>>("/admin/users", {
			query,
			requestOptions,
		});
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	listSessions(userId: string, query?: { page?: number; limit?: number }, requestOptions?: RequestOptions): Promise<AdminUserSessionsPage> {
		return this._get("/admin/sessions", {
			query: { ...query, userId },
			requestOptions,
		});
	}

	revokeSession(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/sessions/${this.segment(sessionId)}`, {
			requestOptions,
		});
	}

	/** Issues a single-use registration invite; the token is only in this reply. */
	createRegistrationInvite(requestOptions?: RequestOptions): Promise<RegistrationInvite> {
		return this._post("/admin/registration-invites", {
			body: undefined,
			requestOptions,
		});
	}

	/** The invites that can still be used, without their tokens. */
	listRegistrationInvites(requestOptions?: RequestOptions): Promise<RegistrationInvitesPage> {
		return this._get("/admin/registration-invites", {
			requestOptions,
		});
	}

	revokeRegistrationInvite(inviteId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/registration-invites/${this.segment(inviteId)}`, {
			requestOptions,
		});
	}

	bulkRevokeSessions(body: RevokeUsersSessions, requestOptions?: RequestOptions): Promise<RevokeUsersSessionsResult> {
		return this._post("/admin/sessions/bulk-revoke", {
			body,
			requestOptions,
		});
	}

	get(userId: string, query?: UserByIdQuery, requestOptions?: RequestOptions): Promise<UserByIdResponse> {
		return this._get<UserByIdResponse>(`/admin/users/${this.segment(userId)}`, {
			query,
			requestOptions,
		});
	}

	create(body: AdminCreateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this._post(`/admin/users`, {
			body,
			requestOptions,
		});
	}

	update(userId: string, body: AdminUpdateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this._patch(`/admin/users/${this.segment(userId)}`, {
			body,
			requestOptions,
		});
	}

	updatePassword(userId: string, body: AdminSetUserPassword, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/admin/users/${this.segment(userId)}/password`, {
			body,
			requestOptions,
		});
	}

	delete(userId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/users/${this.segment(userId)}`, {
			requestOptions,
		});
	}

	listProfiles(userId: string, requestOptions?: RequestOptions): Promise<AdminUserProfile[]> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles`, {
			requestOptions,
		});
	}

	// ─── Profile policies ────────────────────────────────────────────────────
	listProfilePolicies(requestOptions?: RequestOptions): Promise<ProfilePolicy[]> {
		return this._get("/profile-policies", {
			requestOptions,
		});
	}

	createProfilePolicy(body: CreateProfilePolicy, requestOptions?: RequestOptions): Promise<ProfilePolicy> {
		return this._post("/profile-policies", {
			body,
			requestOptions,
		});
	}

	updateProfilePolicy(id: string, body: UpdateProfilePolicy, requestOptions?: RequestOptions): Promise<ProfilePolicy> {
		return this._patch(`/profile-policies/${this.segment(id)}`, {
			body,
			requestOptions,
		});
	}

	/** Profiles that used the policy become unrestricted. */
	deleteProfilePolicy(id: string, requestOptions?: RequestOptions): Promise<DeleteProfilePolicyResponse> {
		return this._delete(`/profile-policies/${this.segment(id)}`, {
			requestOptions,
		});
	}

	/** Every rule a policy can set, from core and enabled plugins; render the policy editor from these. */
	listProfilePolicyRules(requestOptions?: RequestOptions): Promise<ProfilePolicyRuleDefinition[]> {
		return this._get("/profile-policies/rules", {
			requestOptions,
		});
	}

	listProfilePolicyTemplates(requestOptions?: RequestOptions): Promise<ProfilePolicyTemplate[]> {
		return this._get("/profile-policies/templates", {
			requestOptions,
		});
	}

	getContentRatings(requestOptions?: RequestOptions): Promise<ContentRatingCatalog> {
		return this._get("/profile-policies/ratings", {
			requestOptions,
		});
	}

	createProfile(userId: string, body: AdminCreateUserProfile, requestOptions?: RequestOptions): Promise<AdminUserProfile> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles`, {
			body,
			requestOptions,
		});
	}

	updateProfile(
		userId: string,
		profileId: string,
		body: AdminUpdateUserProfile,
		requestOptions?: RequestOptions,
	): Promise<AdminUserProfile> {
		return this._patch(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}`, {
			body,
			requestOptions,
		});
	}

	deleteProfile(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}`, {
			requestOptions,
		});
	}

	getProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			requestOptions,
		});
	}

	updateProfilePreferences(
		userId: string,
		profileId: string,
		body: UpdateProfilePreferences,
		requestOptions?: RequestOptions,
	): Promise<ProfilePreferences> {
		return this._patch(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			body,
			requestOptions,
		});
	}

	resetProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._delete(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			requestOptions,
		});
	}

	/** The most recently ended playback sessions, newest first; `limit` caps how many come back. */
	listEndedLiveSessions(options: { limit?: number } = {}, requestOptions?: RequestOptions): Promise<AdminEndedLiveSessionsResponse> {
		return this._get("/admin/live-activity/history", {
			query: options.limit === undefined ? undefined : { limit: String(options.limit) },
			requestOptions,
		});
	}

	getLiveActivity(requestOptions?: RequestOptions): Promise<AdminLiveActivityResponse> {
		return this._get("/admin/live-activity", {
			requestOptions,
		});
	}

	terminateLiveStreams(body: BulkTerminateSessions, requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/admin/live-activity/terminate", {
			body,
			requestOptions,
		});
	}

	terminateLiveStream(sessionId: string, reason?: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/live-activity/${this.segment(sessionId)}`, {
			query: reason ? { reason } : undefined,
			requestOptions,
		});
	}

	previewProgressTransfer(
		userId: string,
		body: SeriesProgressTransferBody,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferPreview> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, {
			body: { ...body, dryRun: true },
			requestOptions,
		});
	}

	transferProgress(
		userId: string,
		body: Omit<SeriesProgressTransferBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferResult> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, {
			body: { ...body, dryRun: false },
			requestOptions,
		});
	}
}
