import type {
	AdminCreateUser,
	AdminCreateUserProfile,
	AdminSetUserPassword,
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
import type {
	AdminEndedLiveSessionsResponse,
	AdminLiveActivityResponse,
	BulkTerminateSessions,
	BulkTerminateSessionsResult,
} from "@sdk/common/admin-live-activity";
import type {
	SeriesProgressTransferBody,
	SeriesProgressTransferPreview,
	SeriesProgressTransferResult,
} from "@sdk/common/admin-progress-transfer";
import type { AdminUsersQuery } from "@sdk/common/admin-queries";
import type { SuccessResponse } from "@sdk/common/api";
import type { SelectFields } from "@sdk/common/contract/fields";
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
	getUsers(query?: AdminUsersQuery, requestOptions?: RequestOptions): Promise<AdminUsersPage> {
		return this._get("/admin/users", {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	getUserSessions(
		userId: string,
		query?: { page?: number; limit?: number },
		requestOptions?: RequestOptions,
	): Promise<AdminUserSessionsPage> {
		return this._get("/admin/sessions", {
			query: { ...query, userId },
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	revokeUserSession(sessionId: string, requestOptions?: RequestOptions): Promise<void> {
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

	revokeUsersSessions(body: RevokeUsersSessions, requestOptions?: RequestOptions): Promise<RevokeUsersSessionsResult> {
		return this._post("/admin/sessions/bulk-revoke", {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getUser<F extends string>(
		userId: string,
		query?: UserByIdQuery<F>,
		requestOptions?: RequestOptions,
	): Promise<SelectFields<UserByIdResponse, F>> {
		return this._get(`/admin/users/${this.segment(userId)}`, {
			query,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	createUser(body: AdminCreateUser, requestOptions?: RequestOptions): Promise<AdminUser> {
		return this._post(`/admin/users`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateUser(
		userId: string,
		body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null },
		requestOptions?: RequestOptions,
	): Promise<AdminUser> {
		return this._patch(`/admin/users/${this.segment(userId)}`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	setUserPassword(userId: string, body: AdminSetUserPassword, requestOptions?: RequestOptions): Promise<void> {
		return this._put<void>(`/admin/users/${this.segment(userId)}/password`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	deleteUser(userId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._delete(`/admin/users/${this.segment(userId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getUserProfiles(userId: string, requestOptions?: RequestOptions): Promise<AdminUserProfile[]> {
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
	getProfilePolicyRules(requestOptions?: RequestOptions): Promise<ProfilePolicyRuleDefinition[]> {
		return this._get("/profile-policies/rules", {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getProfilePolicyTemplates(requestOptions?: RequestOptions): Promise<ProfilePolicyTemplate[]> {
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

	createUserProfile(userId: string, body: AdminCreateUserProfile, requestOptions?: RequestOptions): Promise<AdminUserProfile> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateUserProfile(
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

	deleteUserProfile(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<SuccessResponse> {
		return this._delete(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	getUserProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	updateUserProfilePreferences(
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

	resetUserProfilePreferences(userId: string, profileId: string, requestOptions?: RequestOptions): Promise<ProfilePreferences> {
		return this._delete(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, {
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}

	/**
	 * Link to a session's log archive (ZIP). The URL carries no credentials; the browser opens it
	 * with the session cookie, as it does for the log bundle, and a native caller must attach
	 * the `Cookie` (or `Authorization`) header itself.
	 */
	getLiveSessionLogUrl(sessionId: string): string {
		return this.apiUrl(`/admin/live-activity/${this.segment(sessionId)}/log`).toString();
	}

	/** The most recently ended playback sessions, newest first; `limit` caps how many come back. */
	getEndedLiveSessions(options: { limit?: number } = {}, requestOptions?: RequestOptions): Promise<AdminEndedLiveSessionsResponse> {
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

	terminateLiveStreams(body: BulkTerminateSessions, requestOptions?: RequestOptions): Promise<BulkTerminateSessionsResult> {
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
		body: SeriesProgressTransferBody,
		requestOptions?: RequestOptions,
	): Promise<SeriesProgressTransferResult> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, {
			body,
			signal: requestOptions?.signal,
			timeout: requestOptions?.timeoutMs,
			headers: requestOptions?.headers,
		});
	}
}
