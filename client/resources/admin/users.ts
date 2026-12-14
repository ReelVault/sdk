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
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	listSessions(userId: string, query?: { page?: number; limit?: number }, requestOptions?: RequestOptions): Promise<AdminUserSessionsPage> {
		return this._get("/admin/sessions", {
			query: { ...query, userId },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	revokeSession(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/sessions/${this.segment(sessionId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Issues a single-use registration invite; the token is only in this reply. */
	createRegistrationInvite(requestOptions?: RequestOptions): Promise<RegistrationInvite> {
		return this._post("/admin/registration-invites", {
			body: undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The invites that can still be used, without their tokens. */
	listRegistrationInvites(requestOptions?: RequestOptions): Promise<RegistrationInvitesPage> {
		return this._get("/admin/registration-invites", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	revokeRegistrationInvite(inviteId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/registration-invites/${this.segment(inviteId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	bulkRevokeSessions(body: RevokeUsersSessions, requestOptions?: RequestOptions): Promise<RevokeUsersSessionsResult> {
		return this._post("/admin/sessions/bulk-revoke", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	get(userId: string, query?: UserByIdQuery, requestOptions?: RequestOptions): Promise<UserByIdResponse> {
		return this._get<UserByIdResponse>(`/admin/users/${this.segment(userId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	create(body: AdminCreateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this._post(`/admin/users`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	update(userId: string, body: AdminUpdateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this._patch(`/admin/users/${this.segment(userId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updatePassword(userId: string, body: AdminSetUserPassword, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/admin/users/${this.segment(userId)}/password`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	delete(userId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/users/${this.segment(userId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listProfiles(userId: string, requestOptions?: RequestOptions): Promise<AdminUserProfile[]> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	// ─── Profile policies ────────────────────────────────────────────────────
	listProfilePolicies(requestOptions?: RequestOptions): Promise<ProfilePolicy[]> {
		return this._get("/profile-policies", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	createProfilePolicy(body: CreateProfilePolicy, requestOptions?: RequestOptions): Promise<ProfilePolicy> {
		return this._post("/profile-policies", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateProfilePolicy(id: string, body: UpdateProfilePolicy, requestOptions?: RequestOptions): Promise<ProfilePolicy> {
		return this._patch(`/profile-policies/${this.segment(id)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Profiles that used the policy become unrestricted. */
	deleteProfilePolicy(id: string, requestOptions?: RequestOptions): Promise<DeleteProfilePolicyResponse> {
		return this._delete(`/profile-policies/${this.segment(id)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** Every rule a policy can set, from core and enabled plugins; render the policy editor from these. */
	listProfilePolicyRules(requestOptions?: RequestOptions): Promise<ProfilePolicyRuleDefinition[]> {
		return this._get("/profile-policies/rules", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	listProfilePolicyTemplates(requestOptions?: RequestOptions): Promise<ProfilePolicyTemplate[]> {
		return this._get("/profile-policies/templates", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getContentRatings(requestOptions?: RequestOptions): Promise<ContentRatingCatalog> {
		return this._get("/profile-policies/ratings", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	createProfile(userId: string, body: AdminCreateUserProfile, requestOptions?: RequestOptions): Promise<AdminUserProfile> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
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
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteProfile(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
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
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	resetProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._delete(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** The most recently ended playback sessions, newest first; `limit` caps how many come back. */
	listEndedLiveSessions(options: { limit?: number } = {}, requestOptions?: RequestOptions): Promise<AdminEndedLiveSessionsResponse> {
		return this._get("/admin/live-activity/history", {
			query: options.limit === undefined ? undefined : { limit: String(options.limit) },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getLiveActivity(requestOptions?: RequestOptions): Promise<AdminLiveActivityResponse> {
		return this._get("/admin/live-activity", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	terminateLiveStreams(body: BulkTerminateSessions, requestOptions?: RequestOptions): Promise<BulkResult> {
		return this._post("/admin/live-activity/terminate", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	terminateLiveStream(sessionId: string, reason?: string, requestOptions?: RequestOptions): Promise<void> {
		return this._delete<void>(`/admin/live-activity/${this.segment(sessionId)}`, {
			query: reason ? { reason } : undefined,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	previewProgressTransfer(
		userId: string,
		body: SeriesProgressTransferBody,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferPreview> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, {
			body: { ...body, dryRun: true },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	transferProgress(
		userId: string,
		body: Omit<SeriesProgressTransferBody, "dryRun">,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferResult> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, {
			body: { ...body, dryRun: false },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
