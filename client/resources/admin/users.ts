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

export class AdminUsersClient extends BaseResource {
	getUsers(query?: AdminUsersQuery): Promise<AdminUsersPage> {
		return this._get("/admin/users", { query });
	}

	/** A user's sessions that have not expired, newest first; tokens are never included. */
	getUserSessions(userId: string, query?: { page?: number; limit?: number }): Promise<AdminUserSessionsPage> {
		return this._get("/admin/sessions", { query: { ...query, userId } });
	}

	revokeUserSession(sessionId: string): Promise<void> {
		return this._delete<void>(`/admin/sessions/${this.segment(sessionId)}`);
	}

	/** Issues a single-use registration invite; the token is only in this reply. */
	createRegistrationInvite(): Promise<RegistrationInvite> {
		return this._post("/admin/registration-invites", { body: undefined });
	}

	/** The invites that can still be used, without their tokens. */
	listRegistrationInvites(): Promise<RegistrationInvitesPage> {
		return this._get("/admin/registration-invites");
	}

	revokeRegistrationInvite(inviteId: string): Promise<void> {
		return this._delete<void>(`/admin/registration-invites/${this.segment(inviteId)}`);
	}

	revokeUsersSessions(body: RevokeUsersSessions): Promise<RevokeUsersSessionsResult> {
		return this._post("/admin/sessions/bulk-revoke", { body });
	}

	getUser<F extends string>(userId: string, query?: UserByIdQuery<F>): Promise<SelectFields<UserByIdResponse, F>> {
		return this._get(`/admin/users/${this.segment(userId)}`, { query });
	}

	createUser(body: AdminCreateUser): Promise<AdminUser> {
		return this._post(`/admin/users`, { body });
	}

	updateUser(userId: string, body: { role?: "admin" | "user"; banned?: boolean; banReason?: string | null }): Promise<AdminUser> {
		return this._patch(`/admin/users/${this.segment(userId)}`, { body });
	}

	setUserPassword(userId: string, body: AdminSetUserPassword): Promise<void> {
		return this._put<void>(`/admin/users/${this.segment(userId)}/password`, { body });
	}

	deleteUser(userId: string): Promise<SuccessResponse> {
		return this._delete(`/admin/users/${this.segment(userId)}`);
	}

	getUserProfiles(userId: string): Promise<AdminUserProfile[]> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles`);
	}

	// ─── Profile policies ────────────────────────────────────────────────────
	listProfilePolicies(): Promise<ProfilePolicy[]> {
		return this._get("/profile-policies");
	}

	createProfilePolicy(body: CreateProfilePolicy): Promise<ProfilePolicy> {
		return this._post("/profile-policies", { body });
	}

	updateProfilePolicy(id: string, body: UpdateProfilePolicy): Promise<ProfilePolicy> {
		return this._patch(`/profile-policies/${this.segment(id)}`, { body });
	}

	/** Profiles that used the policy become unrestricted. */
	deleteProfilePolicy(id: string): Promise<DeleteProfilePolicyResponse> {
		return this._delete(`/profile-policies/${this.segment(id)}`);
	}

	/** Every rule a policy can set, from core and enabled plugins; render the policy editor from these. */
	getProfilePolicyRules(): Promise<ProfilePolicyRuleDefinition[]> {
		return this._get("/profile-policies/rules");
	}

	getProfilePolicyTemplates(): Promise<ProfilePolicyTemplate[]> {
		return this._get("/profile-policies/templates");
	}

	getContentRatings(): Promise<ContentRatingCatalog> {
		return this._get("/profile-policies/ratings");
	}

	createUserProfile(userId: string, body: AdminCreateUserProfile): Promise<AdminUserProfile> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles`, { body });
	}

	updateUserProfile(userId: string, profileId: string, body: AdminUpdateUserProfile): Promise<AdminUserProfile> {
		return this._patch(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}`, { body });
	}

	deleteUserProfile(userId: string, profileId: string): Promise<SuccessResponse> {
		return this._delete(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}`);
	}

	getUserProfilePreferences(userId: string, profileId: string): Promise<ProfilePreferences> {
		return this._get(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`);
	}

	updateUserProfilePreferences(userId: string, profileId: string, body: UpdateProfilePreferences): Promise<ProfilePreferences> {
		return this._patch(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`, { body });
	}

	resetUserProfilePreferences(userId: string, profileId: string): Promise<ProfilePreferences> {
		return this._delete(`/admin/users/${this.segment(userId)}/profiles/${this.segment(profileId)}/preferences`);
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
	getEndedLiveSessions(options: { limit?: number } = {}): Promise<AdminEndedLiveSessionsResponse> {
		return this._get("/admin/live-activity/history", {
			query: options.limit === undefined ? undefined : { limit: String(options.limit) },
		});
	}

	getLiveActivity(): Promise<AdminLiveActivityResponse> {
		return this._get("/admin/live-activity");
	}

	terminateLiveStreams(body: BulkTerminateSessions): Promise<BulkTerminateSessionsResult> {
		return this._post("/admin/live-activity/terminate", { body });
	}

	terminateLiveStream(sessionId: string, reason?: string): Promise<void> {
		return this._delete<void>(`/admin/live-activity/${this.segment(sessionId)}`, { query: reason ? { reason } : undefined });
	}

	previewProgressTransfer(userId: string, body: SeriesProgressTransferBody): Promise<SeriesProgressTransferPreview> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, { body: { ...body, dryRun: true } });
	}

	transferProgress(userId: string, body: SeriesProgressTransferBody): Promise<SeriesProgressTransferResult> {
		return this._post(`/admin/users/${this.segment(userId)}/profiles/progress-transfer`, { body });
	}
}
