import { t } from "elysia/type-system";
import { AdminUserProfileSchema, AdminUserSchema } from "./admin";
import { SuccessResponseSchema } from "./api";

/** The number of unread notifications of the caller. */
export const UnreadNotificationCountSchema = t.Object({ count: t.Integer({ minimum: 0 }) }, { $id: "UnreadNotificationCount" });

export type UnreadNotificationCount = typeof UnreadNotificationCountSchema.static;

/** How many rows a delete removed. */
export const DeletedCountResponseSchema = t.Object({ deleted: t.Integer({ minimum: 0 }) }, { $id: "DeletedCountResponse" });

export type DeletedCountResponse = typeof DeletedCountResponseSchema.static;

export const MergeMetadataResponseSchema = t.Object({ success: t.Literal(true), targetId: t.String() }, { $id: "MergeMetadataResponse" });

export type MergeMetadataResponse = typeof MergeMetadataResponseSchema.static;

export const RunWorkerResponseSchema = t.Object(
	{ success: t.Boolean(), jobId: t.String(), operationId: t.Optional(t.String()) },
	{ $id: "RunWorkerResponse" },
);

export type RunWorkerResponse = typeof RunWorkerResponseSchema.static;

export const CancelWorkerResponseSchema = t.Object(
	{ success: t.Boolean(), cancelledCount: t.Integer({ minimum: 0 }) },
	{ $id: "CancelWorkerResponse" },
);

export type CancelWorkerResponse = typeof CancelWorkerResponseSchema.static;

/** What a cancel-all reports; with `dryRun` nothing was cancelled and `cancelledCount` is how many would be. */
export const CancelAllResponseSchema = t.Object(
	{
		success: t.Boolean(),
		dryRun: t.Optional(t.Boolean()),
		cancelledCount: t.Integer({ minimum: 0 }),
		byWorker: t.Optional(t.Array(t.Object({ workerId: t.String(), count: t.Integer({ minimum: 0 }) }))),
	},
	{ $id: "CancelAllResponse" },
);

export type CancelAllResponse = typeof CancelAllResponseSchema.static;

export const ResumeWorkerOperationResponseSchema = t.Object(
	{ success: t.Boolean(), resumed: t.Integer({ minimum: 0 }) },
	{ $id: "ResumeWorkerOperationResponse" },
);

export type ResumeWorkerOperationResponse = typeof ResumeWorkerOperationResponseSchema.static;

export const DeleteProfilePolicyResponseSchema = t.Object(
	{ success: t.Boolean(), releasedProfiles: t.Integer({ minimum: 0 }) },
	{ $id: "DeleteProfilePolicyResponse" },
);

export type DeleteProfilePolicyResponse = typeof DeleteProfilePolicyResponseSchema.static;

export const LogCleanupResultSchema = t.Object(
	{
		scannedCount: t.Integer({ minimum: 0 }),
		deletedCount: t.Integer({ minimum: 0 }),
		freedBytes: t.Integer({ minimum: 0 }),
		retentionDays: t.Integer({ minimum: 0 }),
		dryRun: t.Boolean(),
	},
	{ $id: "LogCleanupResult" },
);

export type LogCleanupResult = typeof LogCleanupResultSchema.static;

export const PluginArtifactStatsSchema = t.Object(
	{ artifacts: t.Array(t.Object({ pluginId: t.String(), kind: t.String(), count: t.Integer({ minimum: 0 }) })) },
	{ $id: "PluginArtifactStats" },
);

export type PluginArtifactStats = typeof PluginArtifactStatsSchema.static;

export const EnqueuedCountResponseSchema = t.Object({ enqueued: t.Integer({ minimum: 0 }) }, { $id: "EnqueuedCountResponse" });

export type EnqueuedCountResponse = typeof EnqueuedCountResponseSchema.static;

export const DeletedOrphanSidecarsResponseSchema = t.Object(
	{ deletedCount: t.Integer({ minimum: 0 }) },
	{ $id: "DeletedOrphanSidecarsResponse" },
);

export type DeletedOrphanSidecarsResponse = typeof DeletedOrphanSidecarsResponseSchema.static;

export const MovedOrphanSidecarsResponseSchema = t.Object(
	{ movedCount: t.Integer({ minimum: 0 }), targetFolder: t.String() },
	{ $id: "MovedOrphanSidecarsResponse" },
);

export type MovedOrphanSidecarsResponse = typeof MovedOrphanSidecarsResponseSchema.static;

export const GenerateTrickplayResponseSchema = t.Object(
	{ success: t.Literal(true), operationId: t.String(), status: t.Literal("pending") },
	{ $id: "GenerateTrickplayResponse" },
);

export type GenerateTrickplayResponse = typeof GenerateTrickplayResponseSchema.static;

export const LibraryIconResponseSchema = t.Object({ icon: t.String() }, { $id: "LibraryIconResponse" });

export type LibraryIconResponse = typeof LibraryIconResponseSchema.static;

export const ClosedCountResponseSchema = t.Object({ closed: t.Integer({ minimum: 0 }) }, { $id: "ClosedCountResponse" });

export type ClosedCountResponse = typeof ClosedCountResponseSchema.static;

export const WatchlistMembershipSchema = t.Object({ inWatchlist: t.Boolean() }, { $id: "WatchlistMembership" });

export type WatchlistMembership = typeof WatchlistMembershipSchema.static;

export const WatchedStateSchema = t.Object({ watched: t.Boolean() }, { $id: "WatchedState" });

export type WatchedState = typeof WatchedStateSchema.static;

export const SwitchProfileResponseSchema = t.Object(
	{ success: t.Boolean(), unlockToken: t.Optional(t.String()) },
	{ $id: "SwitchProfileResponse" },
);

export type SwitchProfileResponse = typeof SwitchProfileResponseSchema.static;

export const ProfileAvatarResponseSchema = t.Object({ avatarUrl: t.String() }, { $id: "ProfileAvatarResponse" });

export type ProfileAvatarResponse = typeof ProfileAvatarResponseSchema.static;

export const MediaFileScanResultSchema = t.Object(
	{
		exists: t.Boolean(),
		readable: t.Boolean(),
		sizeBytes: t.Nullable(t.Number()),
		probeSuccess: t.Boolean(),
		probeErrorCode: t.Nullable(t.String()),
		decodeSuccess: t.Boolean(),
		decodeErrorCode: t.Nullable(t.String()),
		isEnabled: t.Boolean(),
	},
	{ $id: "MediaFileScanResult" },
);

export type MediaFileScanResult = typeof MediaFileScanResultSchema.static;

export const AdminUserFullSchema = t.Object({ user: AdminUserSchema, profiles: t.Array(AdminUserProfileSchema) }, { $id: "AdminUserFull" });

export type AdminUserFull = typeof AdminUserFullSchema.static;

/** What an uninstall dry run would remove. */
export const UninstallPluginPreviewSchema = t.Object(
	{ pluginId: t.String(), dryRun: t.Literal(true), directories: t.Array(t.String()), dataKeys: t.Array(t.String()) },
	{ $id: "UninstallPluginPreview" },
);

export type UninstallPluginPreview = typeof UninstallPluginPreviewSchema.static;

/** An uninstall answers the preview for `dryRun`, and the success otherwise. */
export const UninstallPluginResultSchema = t.Union([SuccessResponseSchema, UninstallPluginPreviewSchema], { $id: "UninstallPluginResult" });

export type UninstallPluginResult = typeof UninstallPluginResultSchema.static;
