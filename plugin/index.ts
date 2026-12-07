export type { Static, TSchema } from "@sinclair/typebox";

export { Type as t } from "@sinclair/typebox";

export type { PluginMediaFile } from "../common";

export type { PluginAccess, PluginAccessContext, PluginAccessDenial, PluginAccessPolicy } from "./access";
export type {
	ConfigDefinition,
	ConfigField,
	InferConfig,
	InferFields,
	PluginConfig,
	PluginConfigField,
	PluginConfigFieldOption,
	PluginConfigFieldType,
	PluginConfigShape,
} from "./config";
export { defineConfig, field, isConfigDefinition } from "./config";
export type {
	PluginEventDataMap,
	PluginEventEnvelope,
	PluginEventHandler,
	PluginEventInput,
	PluginEventMap,
	PluginEventName,
	PluginEventPayload,
	PluginEvents,
} from "./events";
export { createPluginEventPayload, PLUGIN_EVENT_NAMES } from "./events";
export type {
	ArtifactCreationCandidate,
	BeforeArtifactCreateContext,
	BeforeArtifactCreateHook,
	BeforeDownloadQueueContext,
	BeforeDownloadQueueHook,
	BeforeLibraryCreateContext,
	BeforeLibraryCreateHook,
	BeforeMediaRecognitionContext,
	BeforeMediaRecognitionHook,
	BeforeMetadataSaveContext,
	BeforeMetadataSaveHook,
	BeforeNotificationCreateContext,
	BeforeNotificationCreateHook,
	BeforeProfileCreateContext,
	BeforeProfileCreateHook,
	BeforeSeekContext,
	BeforeSeekHook,
	BeforeSettingsUpdateContext,
	BeforeSettingsUpdateHook,
	BeforeStreamInitContext,
	BeforeStreamInitHook,
	BeforeUserCreateContext,
	BeforeUserCreateHook,
	BeforeUserLoginContext,
	BeforeUserLoginHook,
	BeforeUserRegisterContext,
	BeforeUserRegisterHook,
	DownloadQueueCandidate,
	LibraryCreationCandidate,
	MediaRecognitionCandidate,
	NotificationCreationCandidate,
	PluginHooks,
	PluginLoginMethod,
	PluginStreamMode,
	ProfileCreationCandidate,
	SeekCandidate,
	SettingsUpdateCandidate,
	StreamInitCandidate,
	UserCreationCandidate,
	UserLoginCandidate,
	UserRegistrationCandidate,
} from "./hooks";
export { PluginHookRejection, rejectPluginHook } from "./hooks";
export type {
	PluginHttpMethod,
	PluginHttpRequest,
	PluginHttpResponse,
	PluginHttpRoute,
	PluginHttpStream,
	PluginHttpUser,
	PluginRouteAccess,
	RouteDefinition,
} from "./http";
export { created, fail, ok, route, sse } from "./http";
export type {
	PluginCapabilityName,
	PluginContributions,
	PluginDependency,
	PluginManifest,
	PluginOperationContribution,
	PluginOperationPhase,
	PluginPermission,
	PluginProviderContribution,
	PluginProviderKind,
	PluginRouteContribution,
	PluginServiceContract,
} from "./manifest";
export type {
	OutgoingNotification,
	PluginAdminNotification,
	PluginNotification,
	PluginNotificationChannel,
	PluginNotificationChannels,
	PluginNotifications,
} from "./notifications";
export type {
	PluginAfterHandler,
	PluginAroundHandler,
	PluginBeforeHandler,
	PluginOperationId,
	PluginOperationInput,
	PluginOperationMap,
	PluginOperationOutput,
	PluginOperations,
	RankedDiscoveryItem,
	RecommendationsRankInput,
	SearchOperationInput,
	TrendingRankInput,
} from "./operations";
export { PLUGIN_OPERATION_CAPABILITIES, PLUGIN_OPERATION_PHASES, PluginOperationRejection, rejectPluginOperation } from "./operations";
export type { PluginPolicyRuleInput, PluginProfilePolicies } from "./profile-policies";

export type { PluginRealtime, PluginRealtimeRooms, PluginRoom, PluginRoomMember, PluginRoomMessage, PluginRoomOptions } from "./realtime";

export type {
	Ordering,
	ParsedVersion,
	PluginServiceDescriptor,
	PluginServiceErrorCode,
	PluginServices,
	ServiceValue,
} from "./services";
export {
	compareServiceVersions,
	isValidServiceId,
	isValidServiceRange,
	isValidServiceVersion,
	matchesServiceRange,
	PluginServiceError,
	parseServiceVersion,
	SERVICE_ID_PATTERN,
} from "./services";

export type { PluginBlob, PluginBlobMetadata, PluginBlobWriteOptions, PluginStorage } from "./storage";

export { readStored, updateStored } from "./storage";

export type {
	BackoffType,
	ConfiguredReelVaultPlugin,
	ExternalIdentifierAwareProvider,
	ExternalIdentifiers,
	ExtractedFrame,
	ExtractedSprite,
	FrameExtractionRequest,
	FrameImageFormat,
	MediaAnalysis,
	MediaAnalyzer,
	MediaAnalyzerContext,
	MetadataAvailability,
	MetadataProvider,
	MetadataProviderContext,
	PluginAuthBeginInput,
	PluginAuthBeginResult,
	PluginAuthClaims,
	PluginAuthCompleteInput,
	PluginAuthCompleteResult,
	PluginAuthDeviceChallenge,
	PluginAuthInput,
	PluginAuthMethod,
	PluginAuthProvider,
	PluginAuthProviders,
	PluginAuthRedirectChallenge,
	PluginAuthResult,
	PluginEnqueueOptions,
	PluginEpisodeMediaFile,
	PluginFetch,
	PluginHistory,
	PluginHistoryEntry,
	PluginHistoryReadOptions,
	PluginHistoryStats,
	PluginHistoryStatsOptions,
	PluginHost,
	PluginJobContext,
	PluginJobDefinition,
	PluginJobHandle,
	PluginJobOptions,
	PluginLifecycleState,
	PluginLoadPhase,
	PluginMediaDeleteOptions,
	PluginMediaDeleteResult,
	PluginMediaFileInfo,
	PluginMediaFileRef,
	PluginMediaRevision,
	PluginMediaWrite,
	PluginMetadataPatch,
	PluginMetadataWrite,
	PluginModule,
	PluginPlaybackAuthorization,
	PluginPlaybackAuthorizationContext,
	PluginPlaybackAuthorizationResult,
	PluginRuntime,
	PluginScheduledTaskDefinition,
	PluginStatus,
	PluginUserRatingUpdate,
	PluginWatchedUpdate,
	ProviderDiscoveryCategory,
	ProviderDiscoveryPage,
	ProviderDiscoveryRequest,
	ProviderDiscoveryResult,
	ProviderEpisodeResult,
	ProviderImageResult,
	ProviderImageType,
	ProviderMediaType,
	ProviderMetadataResult,
	ProviderPersonGender,
	ProviderPersonResult,
	ProviderRating,
	ProviderRequestHints,
	ProviderResultCast,
	ProviderResultCollection,
	ProviderResultCrew,
	ProviderResultGenre,
	ProviderResultKeyword,
	ProviderResultProductionCompany,
	ProviderSearchRequest,
	ProviderSearchResponse,
	ProviderSearchResult,
	ProviderSeasonResult,
	ProviderStatus,
	ReelVaultPlugin,
	SpriteExtractionRequest,
	SubtitleDownload,
	SubtitleProvider,
	SubtitleProviderContext,
	SubtitleProviderStatus,
	SubtitleSearchRequest,
	SubtitleSearchResult,
} from "./types";

export { definePlugin } from "./types";

export type {
	PluginUiApi,
	PluginUiApiCallOptions,
	PluginUiBufferedRange,
	PluginUiContext,
	PluginUiDeviceContext,
	PluginUiHost,
	PluginUiPlayerContext,
	PluginUiProfileContext,
	PluginUiToastLevel,
	PluginUiUserContext,
} from "./ui-host";

export { PLUGIN_UI_PROTOCOL_VERSION } from "./ui-host";

export type {
	PluginDialogContribution,
	PluginLocalizedText,
	PluginPageContribution,
	PluginSlotAction,
	PluginSlotContribution,
	PluginSlotName,
	PluginSurface,
	PluginSurfaceDefinition,
	PluginTabContribution,
	PluginTabHostName,
	PluginUiManifest,
	PluginUiManifestResponse,
} from "./ui-manifest";

export type {
	PluginSchemaAction,
	PluginSchemaCondition,
	PluginSchemaDataSource,
	PluginSchemaField,
	PluginSchemaFieldNode,
	PluginSchemaNode,
	PluginSchemaValue,
	PluginUiSchemaSurface,
} from "./ui-schema";

export type {
	PluginCspDirective,
	PluginCspDirectives,
	PluginDialogSize,
	PluginSchemaActionType,
	PluginSchemaConditionOp,
	PluginSchemaFieldInput,
} from "./vocabulary";

export {
	PLUGIN_CAPABILITIES,
	PLUGIN_CAPABILITY_SET,
	PLUGIN_CSP_DIRECTIVE_SET,
	PLUGIN_CSP_DIRECTIVES,
	PLUGIN_DIALOG_SIZES,
	PLUGIN_SCHEMA_ACTION_TYPES,
	PLUGIN_SCHEMA_CONDITION_OPS,
	PLUGIN_SCHEMA_FIELD_INPUTS,
	PLUGIN_SCHEMA_NODE_TYPES,
	PLUGIN_SLOT_NAMES,
	PLUGIN_TAB_HOST_NAMES,
} from "./vocabulary";

export type {
	CreateWebhookVerifierOptions,
	WebhookBody,
	WebhookHeaderSource,
	WebhookVerificationResult,
	WebhookVerifier,
	WebhookVerifyErrorCode,
	WebhookVerifyInput,
} from "./webhook";

export { createWebhookVerifier, WEBHOOK_REPLAY_CACHE_LIMIT } from "./webhook";
